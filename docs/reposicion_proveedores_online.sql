-- Costes de envío de proveedores online (requiere docs/reposicion_proveedores.sql).
-- Ejecutar manualmente en el SQL Editor de Supabase ANTES de desplegar este cambio. Idempotente.

alter table public.proveedores
  add column if not exists gasto_envio numeric(10,2) not null default 0 check (gasto_envio >= 0),
  add column if not exists envio_gratis_desde numeric(10,2) check (envio_gratis_desde is null or envio_gratis_desde > 0);

-- Datos de prueba: el proveedor online ficticio cobra 4,50 € de envío, gratis desde 30 €.
update public.proveedores
set gasto_envio = 4.50, envio_gratis_desde = 30
where nombre = '(Prueba) Clean Express Online';
