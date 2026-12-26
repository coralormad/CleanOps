# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

CleanOps ("Vite Control - Fichaje") is a Spanish-language PWA for cleaning-crew time tracking: staff clock in/out (`fichaje`) by scanning a QR code at a site, optionally with geofence validation and a photo, and admins manage employees, shifts, leave requests, and reports. It's a two-folder repo: a Vite/React frontend and a Supabase backend (Postgres + Auth + Storage + one Edge Function).

## Commands

All frontend work happens inside `frontend/`:

```bash
cd frontend
npm install
npm run dev       # Vite dev server
npm run build      # tsc -b (project references) && vite build
npm run lint       # eslint .
npm run preview    # preview a production build
```

There is no test suite in this repo (no Jest/Vitest config, no test files) — don't assume one exists.

The root `package.json` only declares the `supabase` CLI as a dev dependency plus a couple of libs shared conceptually with the frontend; there's no root build/dev script. Supabase CLI usage (from repo root, where `supabase/config.toml` lives):

```bash
npx supabase login
npx supabase functions deploy crear-empleada
```

There are no automatic SQL migrations — the Postgres schema (tables, RPC functions, RLS policies) is managed in the Supabase project dashboard. The older tables have no schema file, so infer their shape from the columns used in the query call sites (`.select(...)`, `.insert(...)`). The newer features ship idempotent SQL scripts that must be run **manually** in the Supabase SQL Editor: `docs/reposicion*.sql` (Reposición) and `supabase/sql/*.sql` (later phases). Each script states which ones must run before it. `supabase/sql/fase5_prueba_fiable.sql` (reliable check-in evidence) must run **before** deploying the frontend that calls `registrar_fichaje`. `supabase/sql/fase6_integridad_cuentas.sql` runs last: fichajes block the deletion of their employee or site, and inactive accounts are cut off on every table by restrictive RLS policies (re-run it after adding a table).

### Environment

The frontend needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `frontend/.env.local` (see `frontend/src/lib/supabaseClient.ts`, which throws on startup if they're missing). The Edge Function needs `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `SUPABASE_ANON_KEY` set as function secrets in Supabase.

## Architecture

### Two roles, two route trees

`useAuth.tsx` (`AuthProvider`/`useAuth`) loads a profile from the `empleadas` table keyed by the Supabase Auth user id, exposing `rol: 'empleada' | 'supervisor' | 'gerencia'`. A deactivated profile (`activo: false`) is force-signed-out client-side, and also loses access server-side: `get_my_rol()`, `es_staff()` and `es_activa()` all require `activo`, and the Edge Function checks it too.

`App.tsx` defines two route subtrees, each behind `ProtectedRoute` with a `rolesPermitidos` allowlist:
- `/` (`EmployeeLayout`) — role `empleada`: fichar, horario, historial, justificantes, reposicion.
- `/admin` (`AdminLayout`) — roles `supervisor`/`gerencia`: dashboard, empleadas, fichajes, solicitudes, reposicion, precios, informes, configuracion.

`ProtectedRoute` redirects unauthenticated users to `/login` and redirects users with the wrong role to their own home (`/` or `/admin/dashboard`) rather than showing a 403. When it sends someone to `/login` it passes the requested path in router state (`desde`), and `Login.tsx` returns there after signing in (only internal paths; anything else falls back to `/`), so deep links such as notification links survive the login. Nav item lists live in `src/config/adminNav.ts` / `employeeNav.ts` and drive the navigation of both layouts (`layout/Marco.tsx`: sidebar, header, mobile drawer and, for employees, the bottom bar) — add new admin/employee pages there as well as in `App.tsx`.

### Data access: no ORM, one hook per feature

There's no API layer or repository abstraction — components call `supabase.from(...)` directly, but always from inside a `src/hooks/use*.ts` hook, never straight from a page/component. Follow that pattern for new features: a hook owns loading state, the Supabase query, and any derived/mutating logic; pages just consume it. Tables currently in use: `empleadas`, `fichajes`, `turnos`, `justificantes`, `notificaciones`, `ubicaciones_portales`, and, for Reposición, `productos`, `solicitudes_reposicion`, `proveedores`, `precios_producto` (plus `rangos_precio` for the Precios page).

Row-querying via the anon key can't reach `auth.users` directly, so where employee emails are needed the code calls a Postgres RPC instead (`supabase.rpc('get_emails_empleadas')` in `useEmpleadas.ts`) rather than querying auth tables — follow this pattern for anything else that needs privileged/joined data instead of trying to add a client-side join.

### Check-in flow and offline queue

`useCheckIn.ts` is the core domain logic. The server, not the phone, decides whether a check-in is inside the geofence:
1. In `registrarFichaje`, capture the position first (`lib/geoValidation.ts`, 8s timeout, fails soft to `null`). It is captured **before** queueing, so an offline check-in keeps the position where the worker actually was.
2. Optionally upload a photo to the **private** `fichajes` bucket at `<empleadaId>/<fichajeId>.<ext>`. The DB columns `foto_antes_url`/`foto_despues_url` now store that path (old rows hold a public URL; `rutaDeFoto` in `lib/fotosFichaje.ts` extracts the path). Staff photos are signed in `useAdminFichajes` via `obtenerUrlFoto`, never `getPublicUrl`.
3. Call the Postgres function `registrar_fichaje` (`supabase/sql/fase5_prueba_fiable.sql`) with the QR code, type, captured coordinates, device time, photo path and a client-generated id. The function looks up the site, computes the Haversine distance, sets `metodo` (`qr_geo`/`qr_sin_gps`), `dentro_del_radio` and `fecha_hora_servidor`, clamps a future device time to server time, and for an out-of-radius check-in inserts the staff notification itself. Employees can no longer insert into `fichajes` directly (RLS: staff only, for the manual supervisor close-out in `useCerrarFichaje`).
4. The id makes the call idempotent: re-sending the same id returns the existing check-in instead of duplicating it.
5. If offline (`!navigator.onLine`) or the call fails with a network error (supabase-js returns an error with no `code`, it does not throw), the check-in is queued in IndexedDB (`lib/offlineQueue.ts`, via `idb`, same id, with the captured position) and retried via `sincronizarPendientes()`. Definitive server rejections (unknown QR, deactivated account) return `ok: false` and are not queued.

If you touch check-in logic, preserve the offline-first contract: a `registrarFichaje` call must never fail outright due to connectivity — it should queue and report success with a "saved offline" message.

Out-of-geofence check-ins aren't blocked, just flagged (`dentro_del_radio: false`). Limit: coordinates still come from the phone, so a spoofed GPS cannot be detected; the server only guarantees that distance, radius and time are not client-supplied.

### Notifications

`notificaciones` rows have a `destino` of `'staff'` or `'empleada_especifica'` (+ `destinatario_id`). `notificarStaff`/`notificarEmpleada` (`lib/notificaciones.ts`) insert them (RLS: any active employee may notify staff, only staff may notify a specific employee, and `enlace` must be an internal path starting with `/`; the out-of-radius notice is created by `registrar_fichaje`, not the client); `useNotificaciones.ts` reads them scoped by role and exposes `marcarLeida`/`marcarTodasLeidas`. `NotificationBell.tsx` is the shared UI entry point for both layouts. Its dropdown has *Todas* / *Reposición* filters (Reposición = notifications whose `enlace` contains `reposicion`, with its own unread count; "mark all read" acts only on the visible ones).

### Privileged operations go through the Edge Function

Creating a new employee requires `auth.admin.createUser`, which needs the service-role key and must never be called from the frontend with the anon key. That flow lives entirely in `supabase/functions/crear-empleada/index.ts`: it authenticates the caller from their JWT, re-checks their role is `supervisor`/`gerencia` server-side using a service-role client, creates the Auth user, then inserts the `empleadas` row — rolling back the Auth user if the profile insert fails. Any new admin-only mutation that needs elevated privileges (not just RLS-scoped queries) should follow this same pattern: a new Edge Function, not a frontend call with a stronger key.

### Reposición (product replenishment)

Cleaning staff request supplies per site; admins manage the catalogue, compare supplier prices and plan the purchase. Pieces:

- **Employee** (`/reposicion`, `pages/employee/ReposicionPage.tsx`): form (active product, site, integer quantity, notes) plus own request history. Hook: `useMisReposiciones` (notifies staff via `notificarStaff`). The Fichar screen shows a compact summary card (`components/ResumenReposicion.tsx`: pending/approved counts, latest request, link); it fails soft so it never gets in the way of check-in. *Mi horario* (`pages/employee/HorarioPage.tsx`) has a *Reposición* tab (`HorarioReposicion.tsx`): per building of her shifts, the days, her latest requests there and a link to `/reposicion` (matching by building name; reuses `useMisTurnos` + `useMisReposiciones`). *Justificantes* (`pages/employee/JustificantesPage.tsx`) has a read-only *Reposición* tab (`JustificantesReposicion.tsx`): all her requests with a state filter and a link to `/reposicion` for new ones. *Historial* (`pages/employee/HistorialPage.tsx`) keeps the date/building filters in the container and shares them between *Fichajes* and a *Reposición* tab (`HistorialReposicion.tsx`): her requests in that period grouped by building, with the number of fichajes there (building matched by name).
- **Admin** (`/admin/reposicion`, `pages/admin/ReposicionPage.tsx`): tabs *Solicitudes* (state flow `pendiente → aprobada → entregada`, or `rechazada`; notifies the employee; CSV export via `lib/csvExport.ts`), *Productos*, and — in `pages/admin/ReposicionCompras.tsx` — *Comparativo* (price table, cheapest highlighted), *Proveedores* (manual creation with `DireccionBuscador`/Nominatim; online suppliers have no address but `gasto_envio` and `envio_gratis_desde`) and *Ruta de compra*. Hooks: `useReposiciones`, `useProductos`, `useProveedores`, `usePrecios`.
- **Reports** (`InformesPage.tsx`, tab *Reposición*): date-filtered summary (counts by state, average resolution time), weekly evolution chart (stacked by state, `agruparPorSemana`, empty weeks included), units per product chart, tables per site and per employee, detail list and CSV export. Aggregations live in `lib/informeReposicion.ts` and reuse `useReposiciones`; quantities are only summed within one product because each has its own unit.
- **Data/security**: SQL in `docs/` (`reposicion.sql` → `reposicion_proveedores.sql` → `reposicion_proveedores_online.sql`; then `supabase/sql/fase3_proveedores_precios.sql` for volume discounts). RLS: employees only see/insert their own requests (always `pendiente`); suppliers and prices are staff-only through the `es_staff()` SQL function. `proveedores` columns `gasto_envio`/`envio_gratis_desde` must exist or the supplier list comes back empty.
- **Purchase planner** (`lib/rutaCompra.ts`, `components/MapaRuta.tsx`, lazy-loaded Leaflet): `optimizarCompra` picks which suppliers to use by minimising `product price + online shipping + costePorKm × round-trip distance` (default 0.30 €/km, editable). It tries every subset of the 10 nearest shops and 4 online suppliers, orders stops by nearest neighbour (haversine, one-way out and back to the site), then `completarEnvioGratis` greedily moves products to an online supplier to reach its free-shipping threshold when that lowers the total (heuristic, not exact). It also returns the "only shops" and "only online" alternatives so the UI can say whether a trip is worth it. The drawn route uses the public OSRM service and falls back to straight lines if it fails. Only base prices (`cantidad_minima = 0`) are used; volume tiers are handled in the Precios page (`lib/comparativaPrecios.ts`).

- **Dashboard** (`pages/admin/DashboardPage.tsx`): tabs *General* (who is working now, a "Necesita tu atención" row with pending fichajes/justificantes/reposición linking to each page, 7-day chart) and *Reposición* (`DashboardReposicion.tsx`): KPIs (pendientes, aprobadas, entregadas 30 días, tiempo medio), 5 latest pending requests with quick approve/reject (`useReposiciones.cambiarEstado`) and top products of the last 30 days.
- **Empleadas** (`pages/admin/EmpleadasPage.tsx`, tab *Reposición* in `EmpleadasReposicion.tsx`): per-employee totals (solicitudes, pendientes, entregadas, rechazadas, última) with a selector and the selected employee's request history; reuses `useReposiciones` + `useEmpleadas`.
- **Fichajes** (`pages/admin/FichajesPage.tsx`, tab *Reposición* in `FichajesReposicion.tsx`): date and site filters, solicitudes per site next to the number of fichajes in the same period, and the request detail; reuses `useReposiciones` + `useAdminFichajes`.
- **Solicitudes** (`pages/admin/SolicitudesPage.tsx`, tab *Reposición* in `SolicitudesReposicion.tsx`): quick approval inbox (state filter, default pendientes; approve/reject/mark delivered via `useReposiciones.cambiarEstado`) with a link to `/admin/reposicion` for catalogue and CSV export.
- **Configuración** (`pages/admin/ConfiguracionPage.tsx`, tab *Reposición* in `ConfiguracionReposicion.tsx`): read-only summary (active/inactive products, link to `/admin/reposicion`), products assigned per building with `ProductosEdificioModal` to edit them, and the SQL script order. No Reposición settings are persisted (e.g. `costePorKm` stays a field in the route planner).
- **Precios** (`pages/admin/PreciosPage.tsx`, tab *Reposición* in `PreciosReposicion.tsx`): approved/delivered requests of the last 30 days valued with `evaluarProducto` (volume tiers applied using the requested units as consumption): best supplier, unit price and estimated cost per product, a total, and a warning for products without a loaded price. `useReposiciones` (staff) now also selects `producto_id`.

- **Ayuda** (`pages/AyudaPage.tsx`, routes `/ayuda` and `/admin/ayuda`, `rol` prop): static help page shared by both roles with tabs *General* and *Reposición* (how to request, states and notifications for employees; approval flow, catalogue/prices and reports for admins). No data access, no hook.

### Reports/exports

`InformesPage.tsx` composes report data from hooks like `useInformeFueraDeRadio.ts`, `useAdminFichajes.ts`, etc., and exports via `lib/exportarHojas.ts` / `lib/csvExport.ts` (CSV).

### Styling and PWA

Tailwind v4 is configured CSS-first (no `tailwind.config.js`) — design tokens (`--color-primary`, `--color-surface`, fonts, etc.) live in `@theme` inside `frontend/src/index.css`, wired up via the `@tailwindcss/vite` plugin in `vite.config.ts`. Reuse those tokens for new UI rather than hardcoding colors.

Shared UI pieces in `src/components/`, use them instead of hand-writing the markup: `Pestanas` (section tabs), `Filtros` (state chips), `InsigniaEstado` (state badge), `Indicador` (KPI), `BotonConfirmar` (two-tap destructive action), `Modal` (native `<dialog>`, bottom sheet on mobile).

Motion follows Emil Kowalski's design-engineering guidelines: no entrance animation on lists, tables, tabs or charts (seen many times a day); only `transform`/`translate`/`scale`/`opacity`, under 300ms (drawer/sheet a bit more), with the `--ease-*` tokens and `@starting-style` instead of keyframes. Press feedback, 44px touch targets and 16px inputs on touch screens are global in `index.css`; add `sin-pulso` to buttons that should not scale (tabs, list rows).

The app is a PWA via `vite-plugin-pwa`, configured in `vite.config.ts` (manifest name/colors/icons). It's deployed to Vercel; `frontend/vercel.json` rewrites all paths to `/index.html` for SPA client-side routing — keep this in mind if you see 404s on direct links to nested routes.

## Conventions

- **Spanish throughout**: UI text, variable/function names, table/column names, and commit messages are all in Spanish, matching the business domain (`fichaje` = clock-in/out, `empleada` = employee, `turno` = shift, `justificante` = leave/excuse request, `ubicacion` = site). Match this when adding code — don't switch to English identifiers in the middle of a Spanish-named module.
- Commit messages are short, descriptive, imperative/noun-phrase Spanish summaries (e.g. `Grafico de horas por empleada en Informes`, `Arreglo: fallback de rutas para SPA en Vercel`); fixes are often prefixed `Arreglo:`.
