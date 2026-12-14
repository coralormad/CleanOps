-- Proveedores y comparativo de precios (requiere docs/reposicion.sql ejecutado antes).
-- Ejecutar manualmente en el SQL Editor de Supabase. Idempotente.

create table if not exists public.proveedores (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  tipo text not null default 'tienda' check (tipo in ('tienda','mayorista','online')),
  direccion text,
  latitud double precision,
  longitud double precision,
  web text,
  activo boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.precios_producto (
  id uuid primary key default gen_random_uuid(),
  producto_id uuid not null references public.productos(id) on delete cascade,
  proveedor_id uuid not null references public.proveedores(id) on delete cascade,
  precio numeric(10,2) not null check (precio > 0),
  updated_at timestamptz not null default now(),
  unique (producto_id, proveedor_id)
);

create index if not exists precios_producto_producto_idx on public.precios_producto (producto_id);

alter table public.proveedores enable row level security;
alter table public.precios_producto enable row level security;

-- Solo staff (supervisor/gerencia) ve y gestiona proveedores y precios.
drop policy if exists proveedores_staff_all on public.proveedores;
create policy proveedores_staff_all on public.proveedores
  for all to authenticated
  using (public.es_staff()) with check (public.es_staff());

drop policy if exists precios_staff_all on public.precios_producto;
create policy precios_staff_all on public.precios_producto
  for all to authenticated
  using (public.es_staff()) with check (public.es_staff());

-- ---------------------------------------------------------------
-- DATOS DE PRUEBA (ficticios; coordenadas aproximadas de Madrid)
-- ---------------------------------------------------------------
insert into public.proveedores (nombre, tipo, direccion, latitud, longitud)
select v.nombre, v.tipo, v.direccion, v.latitud, v.longitud
from (values
  ('(Prueba) Droguería Central',   'tienda',    'Calle de Atocha, Madrid',          40.4119, -3.6998),
  ('(Prueba) Limpiezas Mayoristas','mayorista', 'Calle de Embajadores, Madrid',      40.4010, -3.6990),
  ('(Prueba) Suministros Norte',   'mayorista', 'Paseo de la Castellana, Madrid',    40.4560, -3.6900),
  ('(Prueba) Clean Express Online','online',    null,                                null,    null)
) as v(nombre, tipo, direccion, latitud, longitud)
where not exists (select 1 from public.proveedores p where p.nombre = v.nombre);

insert into public.productos (nombre, unidad)
select v.nombre, v.unidad
from (values
  ('Lejía 5 L', 'garrafa'),
  ('Fregasuelos 5 L', 'garrafa'),
  ('Desengrasante 750 ml', 'botella'),
  ('Bayetas de microfibra (pack 10)', 'pack'),
  ('Bolsas de basura 100 L (rollo 10)', 'rollo'),
  ('Papel higiénico industrial (pack 6)', 'pack'),
  ('Guantes de nitrilo (caja 100)', 'caja')
) as v(nombre, unidad)
where not exists (select 1 from public.productos p where p.nombre = v.nombre);

insert into public.precios_producto (producto_id, proveedor_id, precio)
select pr.id, pv.id, v.precio
from (values
  ('Lejía 5 L',                          '(Prueba) Droguería Central',    3.95),
  ('Lejía 5 L',                          '(Prueba) Limpiezas Mayoristas', 2.80),
  ('Lejía 5 L',                          '(Prueba) Suministros Norte',    3.10),
  ('Lejía 5 L',                          '(Prueba) Clean Express Online', 3.40),
  ('Fregasuelos 5 L',                    '(Prueba) Droguería Central',    8.90),
  ('Fregasuelos 5 L',                    '(Prueba) Limpiezas Mayoristas', 6.75),
  ('Fregasuelos 5 L',                    '(Prueba) Clean Express Online', 7.20),
  ('Desengrasante 750 ml',               '(Prueba) Droguería Central',    3.20),
  ('Desengrasante 750 ml',               '(Prueba) Suministros Norte',    2.65),
  ('Desengrasante 750 ml',               '(Prueba) Clean Express Online', 2.90),
  ('Bayetas de microfibra (pack 10)',    '(Prueba) Droguería Central',    7.50),
  ('Bayetas de microfibra (pack 10)',    '(Prueba) Limpiezas Mayoristas', 5.90),
  ('Bayetas de microfibra (pack 10)',    '(Prueba) Suministros Norte',    6.40),
  ('Bolsas de basura 100 L (rollo 10)',  '(Prueba) Limpiezas Mayoristas', 2.35),
  ('Bolsas de basura 100 L (rollo 10)',  '(Prueba) Suministros Norte',    2.10),
  ('Bolsas de basura 100 L (rollo 10)',  '(Prueba) Clean Express Online', 2.50),
  ('Papel higiénico industrial (pack 6)','(Prueba) Droguería Central',    9.80),
  ('Papel higiénico industrial (pack 6)','(Prueba) Suministros Norte',    8.60),
  ('Guantes de nitrilo (caja 100)',      '(Prueba) Limpiezas Mayoristas', 6.20),
  ('Guantes de nitrilo (caja 100)',      '(Prueba) Suministros Norte',    5.85),
  ('Guantes de nitrilo (caja 100)',      '(Prueba) Clean Express Online', 6.00)
) as v(producto, proveedor, precio)
join public.productos pr on pr.nombre = v.producto
join public.proveedores pv on pv.nombre = v.proveedor
on conflict (producto_id, proveedor_id) do nothing;

-- Limpieza de los datos de prueba (ejecutar solo cuando ya no hagan falta):
--   delete from public.proveedores where nombre like '(Prueba)%';   -- borra también sus precios
