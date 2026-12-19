-- Fase 2: cuestionario de fin de turno.
-- Aplicar manualmente en el SQL Editor de Supabase (el repo no versiona el esquema).
-- Supone que los ids de ubicaciones_portales, productos, fichajes y empleadas son uuid.

-- Productos asignados a cada edificio
create table if not exists productos_ubicacion (
  ubicacion_id uuid not null references ubicaciones_portales(id) on delete cascade,
  producto_id  uuid not null references productos(id) on delete cascade,
  primary key (ubicacion_id, producto_id)
);

-- Un cuestionario por fichaje de salida (y por empleada)
create table if not exists cuestionarios_turno (
  id           uuid primary key default gen_random_uuid(),
  fichaje_id   uuid not null unique references fichajes(id) on delete cascade,
  empleada_id  uuid not null references empleadas(id),
  ubicacion_id uuid not null references ubicaciones_portales(id),
  created_at   timestamptz not null default now()
);

-- Respuesta por producto: tick = usado; cantidad obligatoria si hay tick
create table if not exists cuestionario_items (
  id              uuid primary key default gen_random_uuid(),
  cuestionario_id uuid not null references cuestionarios_turno(id) on delete cascade,
  producto_id     uuid not null references productos(id),
  usado           boolean not null,
  cantidad_aprox  numeric check (cantidad_aprox is null or cantidad_aprox > 0),
  unique (cuestionario_id, producto_id),
  check (usado = false or cantidad_aprox is not null)
);

alter table productos_ubicacion  enable row level security;
alter table cuestionarios_turno  enable row level security;
alter table cuestionario_items   enable row level security;

-- Staff: gestion completa
drop policy if exists staff_all on productos_ubicacion;
create policy staff_all on productos_ubicacion for all
  using (exists (select 1 from empleadas e where e.id = auth.uid() and e.rol in ('supervisor','gerencia')))
  with check (exists (select 1 from empleadas e where e.id = auth.uid() and e.rol in ('supervisor','gerencia')));
drop policy if exists staff_select on cuestionarios_turno;
create policy staff_select on cuestionarios_turno for select
  using (exists (select 1 from empleadas e where e.id = auth.uid() and e.rol in ('supervisor','gerencia')));
drop policy if exists staff_select on cuestionario_items;
create policy staff_select on cuestionario_items for select
  using (exists (select 1 from empleadas e where e.id = auth.uid() and e.rol in ('supervisor','gerencia')));

-- Empleada: lee los productos asignados y crea/lee sus propios cuestionarios
drop policy if exists empleada_select on productos_ubicacion;
create policy empleada_select on productos_ubicacion for select using (auth.uid() is not null);
drop policy if exists empleada_all on cuestionarios_turno;
create policy empleada_all on cuestionarios_turno for all
  using (empleada_id = auth.uid()) with check (empleada_id = auth.uid());
drop policy if exists empleada_all on cuestionario_items;
create policy empleada_all on cuestionario_items for all
  using (exists (select 1 from cuestionarios_turno c where c.id = cuestionario_id and c.empleada_id = auth.uid()))
  with check (exists (select 1 from cuestionarios_turno c where c.id = cuestionario_id and c.empleada_id = auth.uid()));
