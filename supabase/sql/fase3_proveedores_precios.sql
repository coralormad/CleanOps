-- Fase 3: proveedores, precios con descuentos por volumen y rangos de precio.
-- Aplicar manualmente en el SQL Editor de Supabase (despues de la fase 2).
-- Supone que productos.id es uuid.

create table if not exists proveedores (
  id     uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  activo boolean not null default true
);

-- Un precio por producto, proveedor y tramo de cantidad (cantidad_minima = 0 es el precio base)
create table if not exists precios_producto (
  id              uuid primary key default gen_random_uuid(),
  producto_id     uuid not null references productos(id) on delete cascade,
  proveedor_id    uuid not null references proveedores(id) on delete cascade,
  precio_unitario numeric not null check (precio_unitario > 0),
  cantidad_minima numeric not null default 0 check (cantidad_minima >= 0),
  created_at      timestamptz not null default now(),
  unique (producto_id, proveedor_id, cantidad_minima)
);

-- Rangos de precio definidos por el admin (precio_max null = sin limite)
create table if not exists rangos_precio (
  id         uuid primary key default gen_random_uuid(),
  nombre     text not null,
  precio_min numeric not null check (precio_min >= 0),
  precio_max numeric,
  check (precio_max is null or precio_max > precio_min)
);

alter table proveedores     enable row level security;
alter table precios_producto enable row level security;
alter table rangos_precio   enable row level security;

create policy staff_all on proveedores for all
  using (exists (select 1 from empleadas e where e.id = auth.uid() and e.rol in ('supervisor','gerencia')))
  with check (exists (select 1 from empleadas e where e.id = auth.uid() and e.rol in ('supervisor','gerencia')));
create policy staff_all on precios_producto for all
  using (exists (select 1 from empleadas e where e.id = auth.uid() and e.rol in ('supervisor','gerencia')))
  with check (exists (select 1 from empleadas e where e.id = auth.uid() and e.rol in ('supervisor','gerencia')));
create policy staff_all on rangos_precio for all
  using (exists (select 1 from empleadas e where e.id = auth.uid() and e.rol in ('supervisor','gerencia')))
  with check (exists (select 1 from empleadas e where e.id = auth.uid() and e.rol in ('supervisor','gerencia')));
