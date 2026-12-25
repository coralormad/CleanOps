-- Reposición de productos (MVP: solo solicitudes, sin control de stock).
-- Ejecutar manualmente en el SQL Editor de Supabase. Idempotente.

create table if not exists public.productos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  unidad text not null default 'unidad',
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.solicitudes_reposicion (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references public.productos(id),
  ubicacion_id uuid not null references public.ubicaciones_portales(id),
  empleada_id uuid not null references public.empleadas(id) default auth.uid(),
  cantidad integer not null check (cantidad > 0),
  estado text not null default 'pendiente'
    check (estado in ('pendiente','aprobada','entregada','rechazada')),
  notas text,
  created_at timestamptz not null default now(),
  resuelta_at timestamptz
);

create index if not exists solicitudes_reposicion_estado_idx
  on public.solicitudes_reposicion (estado, created_at desc);
create index if not exists solicitudes_reposicion_empleada_idx
  on public.solicitudes_reposicion (empleada_id, created_at desc);

-- Helper: rol staff (supervisor/gerencia) del usuario autenticado.
create or replace function public.es_staff()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.empleadas
    where id = auth.uid() and activo and rol in ('supervisor','gerencia')
  );
$$;

alter table public.productos enable row level security;
alter table public.solicitudes_reposicion enable row level security;

-- productos: lectura para autenticadas, escritura solo staff
drop policy if exists productos_select on public.productos;
create policy productos_select on public.productos
  for select to authenticated using (true);

drop policy if exists productos_staff_all on public.productos;
create policy productos_staff_all on public.productos
  for all to authenticated
  using (public.es_staff()) with check (public.es_staff());

-- solicitudes: la empleada ve/crea las suyas (siempre pendientes); staff ve y gestiona todas
drop policy if exists solicitudes_select on public.solicitudes_reposicion;
create policy solicitudes_select on public.solicitudes_reposicion
  for select to authenticated
  using (empleada_id = auth.uid() or public.es_staff());

drop policy if exists solicitudes_insert on public.solicitudes_reposicion;
create policy solicitudes_insert on public.solicitudes_reposicion
  for insert to authenticated
  with check (empleada_id = auth.uid() and estado = 'pendiente');

drop policy if exists solicitudes_staff_update on public.solicitudes_reposicion;
create policy solicitudes_staff_update on public.solicitudes_reposicion
  for update to authenticated
  using (public.es_staff()) with check (public.es_staff());
