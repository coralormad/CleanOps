-- Fase 3: descuentos por volumen y rangos de precio.
-- Aplicar manualmente en el SQL Editor de Supabase, DESPUES de docs/reposicion.sql y docs/reposicion_proveedores.sql
-- (usa las tablas proveedores y precios_producto y la funcion es_staff() de la Reposicion).

-- Descuentos por volumen: cantidad_minima = 0 es el precio base; > 0 aplica al comprar esa cantidad o mas
alter table public.precios_producto
  add column if not exists cantidad_minima numeric not null default 0 check (cantidad_minima >= 0);

alter table public.precios_producto drop constraint if exists precios_producto_producto_id_proveedor_id_key;
alter table public.precios_producto drop constraint if exists precios_producto_tramo_key;
alter table public.precios_producto
  add constraint precios_producto_tramo_key unique (producto_id, proveedor_id, cantidad_minima);

-- Rangos de precio definidos por el admin (precio_max null = sin limite)
create table if not exists public.rangos_precio (
  id         uuid primary key default gen_random_uuid(),
  nombre     text not null,
  precio_min numeric not null check (precio_min >= 0),
  precio_max numeric,
  check (precio_max is null or precio_max > precio_min)
);

alter table public.rangos_precio enable row level security;

drop policy if exists rangos_staff_all on public.rangos_precio;
create policy rangos_staff_all on public.rangos_precio
  for all to authenticated
  using (public.es_staff()) with check (public.es_staff());
