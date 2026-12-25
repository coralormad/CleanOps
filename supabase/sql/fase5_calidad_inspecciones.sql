-- Fase 3 (calidad): checklist semanal por edificio.
-- Aplicar manualmente en el SQL Editor de Supabase, DESPUES de supabase/sql/fase2_cuestionario_fin_turno.sql
-- (usa productos_ubicacion) y de docs/reposicion.sql (usa es_staff()).
-- Una inspeccion por edificio y semana (semana = lunes). Las empleadas solo inspeccionan edificios donde tienen turnos.

create table if not exists public.items_inspeccion (
  id            uuid primary key default gen_random_uuid(),
  ubicacion_id  uuid not null references public.ubicaciones_portales(id) on delete cascade,
  texto         text not null check (length(trim(texto)) > 0),
  requiere_foto boolean not null default false,
  activo        boolean not null default true,
  created_at    timestamptz not null default now()
);

create table if not exists public.inspecciones (
  id           uuid primary key default gen_random_uuid(),
  ubicacion_id uuid not null references public.ubicaciones_portales(id) on delete cascade,
  empleada_id  uuid not null references public.empleadas(id),
  semana       date not null,
  puntuacion   numeric not null check (puntuacion between 0 and 100),
  created_at   timestamptz not null default now(),
  unique (ubicacion_id, semana)
);

create table if not exists public.inspeccion_respuestas (
  id            uuid primary key default gen_random_uuid(),
  inspeccion_id uuid not null references public.inspecciones(id) on delete cascade,
  clave         text not null, -- 'producto:<uuid>' o 'item:<uuid>'
  descripcion   text not null,
  ok            boolean not null,
  requiere_foto boolean not null default false,
  foto_url      text,
  unique (inspeccion_id, clave),
  check (not requiere_foto or foto_url is not null)
);

alter table public.items_inspeccion      enable row level security;
alter table public.inspecciones          enable row level security;
alter table public.inspeccion_respuestas enable row level security;

-- Staff: gestion completa
drop policy if exists staff_all on public.items_inspeccion;
create policy staff_all on public.items_inspeccion for all to authenticated
  using (public.es_staff()) with check (public.es_staff());
drop policy if exists staff_all on public.inspecciones;
create policy staff_all on public.inspecciones for all to authenticated
  using (public.es_staff()) with check (public.es_staff());
drop policy if exists staff_all on public.inspeccion_respuestas;
create policy staff_all on public.inspeccion_respuestas for all to authenticated
  using (public.es_staff()) with check (public.es_staff());

-- Empleada: lee los items activos y las cabeceras (para saber si el edificio ya esta inspeccionado esta semana)
drop policy if exists empleada_select on public.items_inspeccion;
create policy empleada_select on public.items_inspeccion for select to authenticated
  using (activo = true);
drop policy if exists empleada_select on public.inspecciones;
create policy empleada_select on public.inspecciones for select to authenticated
  using (true);
-- Solo puede crear/borrar inspecciones propias y en edificios donde tiene turnos
drop policy if exists empleada_insert on public.inspecciones;
create policy empleada_insert on public.inspecciones for insert to authenticated
  with check (
    empleada_id = auth.uid()
    and exists (select 1 from public.turnos t where t.empleada_id = auth.uid() and t.ubicacion_id = inspecciones.ubicacion_id)
  );
drop policy if exists empleada_delete on public.inspecciones;
create policy empleada_delete on public.inspecciones for delete to authenticated
  using (empleada_id = auth.uid());
drop policy if exists empleada_insert on public.inspeccion_respuestas;
create policy empleada_insert on public.inspeccion_respuestas for insert to authenticated
  with check (exists (select 1 from public.inspecciones i where i.id = inspeccion_id and i.empleada_id = auth.uid()));
