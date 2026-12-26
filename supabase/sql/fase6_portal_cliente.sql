-- Fase 4 del roadmap: portal de cliente (solo lectura).
-- Aplicar manualmente en el SQL Editor, DESPUES de fase2_cuestionario_fin_turno.sql, fase5_calidad_inspecciones.sql
-- y docs/reposicion.sql (usa es_staff()).
-- Un cliente ve SOLO los edificios de sus contratos (contratos.cliente = cliente_accesos.cliente).
-- Nunca ve fichajes, costes, margenes ni contratos. Las empleadas se ven por nombre solo en sus edificios.

-- Cuentas de cliente (separadas de empleadas)
create table if not exists public.cliente_accesos (
  usuario_id uuid primary key references auth.users(id) on delete cascade,
  cliente    text not null,
  created_at timestamptz not null default now()
);
alter table public.cliente_accesos enable row level security;

drop policy if exists staff_all on public.cliente_accesos;
create policy staff_all on public.cliente_accesos for all to authenticated
  using (public.es_staff()) with check (public.es_staff());
drop policy if exists propio on public.cliente_accesos;
create policy propio on public.cliente_accesos for select to authenticated
  using (usuario_id = auth.uid());

-- Funciones auxiliares (security definer para no provocar recursion en las politicas)
create or replace function public.es_empleada()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.empleadas e where e.id = auth.uid()) $$;

create or replace function public.ubicaciones_del_cliente()
returns setof uuid language sql stable security definer set search_path = public
as $$
  select c.ubicacion_id from public.contratos c
  join public.cliente_accesos a on a.cliente = c.cliente
  where a.usuario_id = auth.uid();
$$;

create or replace function public.empleadas_de_mis_edificios()
returns setof uuid language sql stable security definer set search_path = public
as $$
  select distinct t.empleada_id from public.turnos t
  where t.ubicacion_id in (select public.ubicaciones_del_cliente());
$$;

-- Endurecer politicas existentes: antes "to authenticated using (true)" dejaba leer a cualquier cuenta, tambien a clientes
drop policy if exists empleada_select on public.inspecciones;
create policy empleada_select on public.inspecciones for select to authenticated
  using (public.es_empleada());

drop policy if exists empleada_select on public.items_inspeccion;
create policy empleada_select on public.items_inspeccion for select to authenticated
  using (activo = true and public.es_empleada());

drop policy if exists empleada_select on public.productos_ubicacion;
create policy empleada_select on public.productos_ubicacion for select to authenticated
  using (public.es_empleada());

-- Lectura del cliente: solo sus edificios
drop policy if exists cliente_select on public.ubicaciones_portales;
create policy cliente_select on public.ubicaciones_portales for select to authenticated
  using (id in (select public.ubicaciones_del_cliente()));

drop policy if exists cliente_select on public.turnos;
create policy cliente_select on public.turnos for select to authenticated
  using (ubicacion_id in (select public.ubicaciones_del_cliente()));

drop policy if exists cliente_select on public.empleadas;
create policy cliente_select on public.empleadas for select to authenticated
  using (id in (select public.empleadas_de_mis_edificios()));

drop policy if exists cliente_select on public.inspecciones;
create policy cliente_select on public.inspecciones for select to authenticated
  using (ubicacion_id in (select public.ubicaciones_del_cliente()));

drop policy if exists cliente_select on public.inspeccion_respuestas;
create policy cliente_select on public.inspeccion_respuestas for select to authenticated
  using (inspeccion_id in (select i.id from public.inspecciones i where i.ubicacion_id in (select public.ubicaciones_del_cliente())));

drop policy if exists cliente_select on public.solicitudes_reposicion;
create policy cliente_select on public.solicitudes_reposicion for select to authenticated
  using (ubicacion_id in (select public.ubicaciones_del_cliente()));

drop policy if exists cliente_select on public.productos;
create policy cliente_select on public.productos for select to authenticated
  using (id in (select s.producto_id from public.solicitudes_reposicion s where s.ubicacion_id in (select public.ubicaciones_del_cliente())));

-- Fotos de inspeccion en el bucket privado "fichajes": el cliente solo puede leer las de sus edificios.
-- foto_url guarda la ruta dentro del bucket; las URLs firmadas se generan en la app.
drop policy if exists cliente_fotos_inspeccion on storage.objects;
create policy cliente_fotos_inspeccion on storage.objects for select to authenticated
  using (
    bucket_id = 'fichajes'
    and name in (
      select r.foto_url from public.inspeccion_respuestas r
      join public.inspecciones i on i.id = r.inspeccion_id
      where i.ubicacion_id in (select public.ubicaciones_del_cliente())
    )
  );
