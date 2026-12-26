-- Fase 4: rentabilidad por centro (contrato de cada ubicacion).
-- Aplicar manualmente en el SQL Editor de Supabase. Requiere la funcion es_staff() (docs/reposicion.sql).

create table if not exists public.contratos (
  id               uuid primary key default gen_random_uuid(),
  ubicacion_id     uuid not null unique references public.ubicaciones_portales(id) on delete cascade,
  cliente          text,
  ingreso_mensual  numeric not null default 0 check (ingreso_mensual >= 0),
  coste_hora       numeric not null default 0 check (coste_hora >= 0),
  updated_at       timestamptz not null default now()
);

alter table public.contratos enable row level security;

drop policy if exists contratos_staff_all on public.contratos;
create policy contratos_staff_all on public.contratos
  for all to authenticated
  using (public.es_staff()) with check (public.es_staff());
