# Vite Control - Fichaje (CleanOps)

PWA en español para el control horario de equipos de limpieza: fichaje por QR con geovalla y foto, turnos, justificantes, informes y reposición de productos. Frontend en Vite + React + TypeScript + Tailwind v4; backend en Supabase (Postgres, Auth, Storage y una Edge Function). Guía técnica para desarrolladores en `../CLAUDE.md`.

## Puesta en marcha

```bash
cd frontend
npm install
npm run dev     # servidor de desarrollo
npm run build   # tsc -b && vite build
npm run lint
```

Variables en `frontend/.env.local`: `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.

## Reposición de productos

Las empleadas solicitan productos por portal y el equipo de gestión decide qué comprar y dónde.

- **Empleadas** (`/reposicion`): formulario de solicitud (producto, portal, cantidad, notas) e historial con el estado de cada petición.
- **Administración** (`/admin/reposicion`):
  - **Solicitudes**: aprobar, marcar como entregada o rechazar; avisa a la empleada y se exporta a CSV.
  - **Productos**: alta, edición y activación del catálogo.
  - **Comparativo**: precio de cada producto por proveedor, con el más barato resaltado y el ahorro posible.
  - **Proveedores**: alta manual (tienda, mayorista u online). Los online llevan gasto de envío y envío gratis desde un importe.
  - **Ruta de compra**: eliges portal de salida, productos y coste por km (0,30 €/km por defecto). La app decide a qué proveedores comprar minimizando precio + envíos + desplazamiento ida y vuelta, reparte la compra para alcanzar el envío gratis cuando compensa, dibuja la ruta en el mapa y dice si hay que ir o basta con pedir online. La ruta usa el servicio público OSRM y, si falla, se dibuja en línea recta.

- **Informes** (`/admin/informes`, pestaña Reposición): filtro por fechas, resumen por estado y tiempo medio de resolución, unidades por producto, tablas por portal y por empleada, detalle y exportación a Excel.

### Base de datos

El esquema de Reposición no se aplica solo: ejecuta los scripts, en este orden, en el SQL Editor de Supabase (son idempotentes):

1. `docs/reposicion.sql`: productos y solicitudes, con RLS.
2. `docs/reposicion_proveedores.sql`: proveedores y precios (incluye datos de prueba "(Prueba)" y cómo borrarlos).
3. `docs/reposicion_proveedores_online.sql`: gastos de envío de proveedores online.
4. `supabase/sql/fase3_proveedores_precios.sql`: descuentos por volumen y rangos de precio.
5. `supabase/sql/fase4_seguridad_f1.sql`: desactivadas sin acceso y fotos privadas (marcar además el bucket como privado).
6. `supabase/sql/fase5_prueba_fiable.sql`: fichaje validado en el servidor, fotos privadas y cierre de la inserción directa en `fichajes`. Ejecutarlo después de la 5 y **antes** de desplegar el frontend que llama a `registrar_fichaje`; allí mismo se explica cómo revisar las políticas antiguas del bucket `fichajes`.

Las empleadas solo ven sus propias solicitudes; proveedores y precios son solo para supervisión y gerencia.

---

# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```
