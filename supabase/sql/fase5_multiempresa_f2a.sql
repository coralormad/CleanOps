-- Fase 5 (F2a): multiempresa. Cada fila de negocio pertenece a una empresa y las politicas RLS
-- solo dejan ver y escribir datos de la empresa del usuario.
-- Aplicar manualmente en el SQL Editor de Supabase, DESPUES de supabase/sql/fase4_seguridad_f1.sql.
-- Es idempotente. ATENCION: el paso 3 asigna TODOS los datos actuales a la empresa inicial
-- "Vite Servicios" (autorizado). Ejecutar en una ventana de poco trafico: los ALTER TABLE toman bloqueos.
--
-- IMPORTANTE para el codigo: las Edge Functions que usan service role (crear-empleada, y la futura
-- registrar-empresa) no tienen auth.uid(), asi que deben enviar empresa_id explicitamente.

-- 1. Empresas -----------------------------------------------------------------
create table if not exists public.empresas (
  id         uuid primary key default gen_random_uuid(),
  nombre     text not null,
  activa     boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.empresas enable row level security;
grant select on public.empresas to authenticated;

insert into public.empresas (id, nombre)
values ('00000000-0000-4000-8000-000000000001', 'Vite Servicios')
on conflict (id) do nothing;

-- 2. empresa_id en las tablas de negocio --------------------------------------
do $$
declare
  t text;
  inicial constant uuid := '00000000-0000-4000-8000-000000000001';
begin
  foreach t in array array[
    'empleadas','ubicaciones_portales','fichajes','turnos','justificantes','notificaciones',
    'productos','proveedores','precios_producto','productos_ubicacion','solicitudes_reposicion',
    'contratos','cliente_accesos','inspecciones','inspeccion_respuestas','items_inspeccion',
    'cuestionarios_turno','cuestionario_items'
  ] loop
    execute format('alter table public.%I add column if not exists empresa_id uuid references public.empresas(id)', t);
    execute format('update public.%I set empresa_id = %L where empresa_id is null', t, inicial);
    execute format('alter table public.%I alter column empresa_id set not null', t);
    execute format('create index if not exists idx_%s_empresa on public.%I (empresa_id)', t, t);
  end loop;
end $$;

-- 3a. Empresa del usuario actual -------------------------------------------------
-- Empleadas activas: su empresa. Clientes: la empresa de su acceso.
-- Cuentas desactivadas o sin acceso: null (ninguna politica les concede nada).
create or replace function public.get_my_empresa()
returns uuid
language sql stable security definer
set search_path = public
as $$
  select coalesce(
    (select e.empresa_id from public.empleadas e where e.id = auth.uid() and e.activo),
    (select a.empresa_id from public.cliente_accesos a where a.usuario_id = auth.uid() limit 1)
  );
$$;

-- Clientes: un contrato solo cuenta para un acceso de la misma empresa
create or replace function public.ubicaciones_del_cliente()
returns setof uuid
language sql stable security definer
set search_path = public
as $$
  select c.ubicacion_id from public.contratos c
  join public.cliente_accesos a on a.cliente = c.cliente and a.empresa_id = c.empresa_id
  where a.usuario_id = auth.uid();
$$;

create or replace function public.empleadas_de_mis_edificios()
returns setof uuid
language sql stable security definer
set search_path = public
as $$
  select distinct t.empleada_id from public.turnos t
  where t.ubicacion_id in (select public.ubicaciones_del_cliente())
    and t.empresa_id = public.get_my_empresa();
$$;

-- 4. Asignacion automatica y proteccion de empresa_id ----------------------------
-- INSERT sin empresa_id: se toma la empresa del usuario. UPDATE: empresa_id no se puede cambiar.
create or replace function public.asignar_empresa()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.empresa_id is null then
      new.empresa_id := public.get_my_empresa();
    end if;
  elsif new.empresa_id is distinct from old.empresa_id then
    raise exception 'empresa_id no se puede cambiar';
  end if;
  return new;
end;
$$;

do $$
declare
  t text;
begin
  foreach t in array array[
    'empleadas','ubicaciones_portales','fichajes','turnos','justificantes','notificaciones',
    'productos','proveedores','precios_producto','productos_ubicacion','solicitudes_reposicion',
    'contratos','cliente_accesos','inspecciones','inspeccion_respuestas','items_inspeccion',
    'cuestionarios_turno','cuestionario_items'
  ] loop
    execute format('drop trigger if exists trg_asignar_empresa on public.%I', t);
    execute format('create trigger trg_asignar_empresa before insert or update on public.%I for each row execute function public.asignar_empresa()', t);
  end loop;
end $$;

-- 5. Politicas: se eliminan TODAS las existentes en estas tablas y en storage.objects
-- (incluidas las que no estan en el repo) y se crean las nuevas. Asi no queda ninguna
-- politica antigua permisiva sumandose por OR.
do $$
declare
  r record;
begin
  for r in
    select schemaname, tablename, policyname from pg_policies
    where (schemaname = 'public' and tablename in (
      'empresas','empleadas','ubicaciones_portales','fichajes','turnos','justificantes','notificaciones',
      'productos','proveedores','precios_producto','productos_ubicacion','solicitudes_reposicion',
      'contratos','cliente_accesos','inspecciones','inspeccion_respuestas','items_inspeccion',
      'cuestionarios_turno','cuestionario_items'))
       or (schemaname = 'storage' and tablename = 'objects')
  loop
    execute format('drop policy if exists %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

-- Empresas
create policy empresas_select_propia on public.empresas
  for select to authenticated
  using (id = public.get_my_empresa());

-- Cliente accesos y contratos (solo staff de la empresa)
create policy cliente_accesos_propio on public.cliente_accesos
  for select to authenticated
  using (usuario_id = auth.uid());
create policy cliente_accesos_staff on public.cliente_accesos
  for all to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa())
  with check (public.es_staff() and empresa_id = public.get_my_empresa());

create policy contratos_staff on public.contratos
  for all to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa())
  with check (public.es_staff() and empresa_id = public.get_my_empresa());

-- Cuestionarios
create policy cuestionarios_turno_empleada on public.cuestionarios_turno
  for all to authenticated
  using (empleada_id = auth.uid() and public.empleada_activa() and empresa_id = public.get_my_empresa())
  with check (empleada_id = auth.uid() and public.empleada_activa() and empresa_id = public.get_my_empresa());
create policy cuestionarios_turno_staff on public.cuestionarios_turno
  for select to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa());

create policy cuestionario_items_empleada on public.cuestionario_items
  for all to authenticated
  using (empresa_id = public.get_my_empresa() and public.empleada_activa() and exists (
    select 1 from public.cuestionarios_turno c
    where c.id = cuestionario_items.cuestionario_id and c.empleada_id = auth.uid()))
  with check (empresa_id = public.get_my_empresa() and public.empleada_activa() and exists (
    select 1 from public.cuestionarios_turno c
    where c.id = cuestionario_items.cuestionario_id and c.empleada_id = auth.uid()));
create policy cuestionario_items_staff on public.cuestionario_items
  for select to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa());

-- Empleadas
create policy empleadas_cliente on public.empleadas
  for select to authenticated
  using (id in (select public.empleadas_de_mis_edificios()) and empresa_id = public.get_my_empresa());
create policy empleadas_select_propio_o_staff on public.empleadas
  for select to authenticated
  using ((id = auth.uid() and public.empleada_activa())
         or (public.es_staff() and empresa_id = public.get_my_empresa()));
create policy empleadas_update_staff on public.empleadas
  for update to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa())
  with check (public.es_staff() and empresa_id = public.get_my_empresa());

-- Fichajes: la empleada indicada debe ser de la misma empresa
create policy fichajes_insert_propio_o_staff on public.fichajes
  for insert to authenticated
  with check (public.empleada_activa() and empresa_id = public.get_my_empresa()
    and (empleada_id = auth.uid() or public.es_staff())
    and exists (select 1 from public.empleadas e
                where e.id = fichajes.empleada_id and e.empresa_id = public.get_my_empresa()));
create policy fichajes_select_propio_o_staff on public.fichajes
  for select to authenticated
  using (empresa_id = public.get_my_empresa()
    and ((empleada_id = auth.uid() and public.empleada_activa()) or public.es_staff()));
create policy fichajes_update_staff_only on public.fichajes
  for update to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa())
  with check (public.es_staff() and empresa_id = public.get_my_empresa());

-- Justificantes
create policy justificantes_insert_propio on public.justificantes
  for insert to authenticated
  with check (empleada_id = auth.uid() and public.empleada_activa() and empresa_id = public.get_my_empresa());
create policy justificantes_select_propio_o_staff on public.justificantes
  for select to authenticated
  using (empresa_id = public.get_my_empresa()
    and ((empleada_id = auth.uid() and public.empleada_activa()) or public.es_staff()));
create policy justificantes_update_staff on public.justificantes
  for update to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa())
  with check (public.es_staff() and empresa_id = public.get_my_empresa());
create policy justificantes_delete_propio_pendiente on public.justificantes
  for delete to authenticated
  using (empleada_id = auth.uid() and public.empleada_activa() and empresa_id = public.get_my_empresa()
    and estado = 'pendiente'::public.estado_justificante);

-- Notificaciones
create policy notificaciones_insert on public.notificaciones
  for insert to authenticated
  with check (empresa_id = public.get_my_empresa() and (public.empleada_activa() or public.es_staff()));
create policy notificaciones_select_propias on public.notificaciones
  for select to authenticated
  using (empresa_id = public.get_my_empresa() and (
    (destino = 'empleada_especifica'::public.destino_notificacion and destinatario_id = auth.uid())
    or (destino = 'staff'::public.destino_notificacion and public.es_staff())));
create policy notificaciones_update_propias on public.notificaciones
  for update to authenticated
  using (empresa_id = public.get_my_empresa() and (
    (destino = 'empleada_especifica'::public.destino_notificacion and destinatario_id = auth.uid())
    or (destino = 'staff'::public.destino_notificacion and public.es_staff())))
  with check (empresa_id = public.get_my_empresa());

-- Reposicion: catalogo, proveedores, precios y solicitudes
create policy productos_empleadas on public.productos
  for select to authenticated
  using (empresa_id = public.get_my_empresa() and (public.empleada_activa() or public.es_staff()));
create policy productos_cliente on public.productos
  for select to authenticated
  using (empresa_id = public.get_my_empresa() and id in (
    select s.producto_id from public.solicitudes_reposicion s
    where s.ubicacion_id in (select public.ubicaciones_del_cliente())
      and s.empresa_id = public.get_my_empresa()));
create policy productos_staff on public.productos
  for all to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa())
  with check (public.es_staff() and empresa_id = public.get_my_empresa());

create policy productos_ubicacion_empleadas on public.productos_ubicacion
  for select to authenticated
  using (public.es_empleada() and empresa_id = public.get_my_empresa());
create policy productos_ubicacion_staff on public.productos_ubicacion
  for all to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa())
  with check (public.es_staff() and empresa_id = public.get_my_empresa());

create policy proveedores_staff on public.proveedores
  for all to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa())
  with check (public.es_staff() and empresa_id = public.get_my_empresa());
create policy precios_producto_staff on public.precios_producto
  for all to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa())
  with check (public.es_staff() and empresa_id = public.get_my_empresa());

create policy solicitudes_insert on public.solicitudes_reposicion
  for insert to authenticated
  with check (empleada_id = auth.uid() and estado = 'pendiente' and public.empleada_activa()
    and empresa_id = public.get_my_empresa());
create policy solicitudes_select on public.solicitudes_reposicion
  for select to authenticated
  using (empresa_id = public.get_my_empresa()
    and ((empleada_id = auth.uid() and public.empleada_activa()) or public.es_staff()));
create policy solicitudes_staff_update on public.solicitudes_reposicion
  for update to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa())
  with check (public.es_staff() and empresa_id = public.get_my_empresa());
create policy solicitudes_cliente on public.solicitudes_reposicion
  for select to authenticated
  using (empresa_id = public.get_my_empresa()
    and ubicacion_id in (select public.ubicaciones_del_cliente()));

-- Turnos
create policy turnos_cliente on public.turnos
  for select to authenticated
  using (empresa_id = public.get_my_empresa() and ubicacion_id in (select public.ubicaciones_del_cliente()));
create policy turnos_select_propio_o_staff on public.turnos
  for select to authenticated
  using (empresa_id = public.get_my_empresa()
    and ((empleada_id = auth.uid() and public.empleada_activa()) or public.es_staff()));
create policy turnos_insert_staff on public.turnos
  for insert to authenticated
  with check (public.es_staff() and empresa_id = public.get_my_empresa());
create policy turnos_update_staff on public.turnos
  for update to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa())
  with check (public.es_staff() and empresa_id = public.get_my_empresa());
create policy turnos_delete_staff on public.turnos
  for delete to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa());

-- Ubicaciones
create policy ubicaciones_cliente on public.ubicaciones_portales
  for select to authenticated
  using (empresa_id = public.get_my_empresa() and id in (select public.ubicaciones_del_cliente()));
create policy ubicaciones_select on public.ubicaciones_portales
  for select to authenticated
  using (empresa_id = public.get_my_empresa() and (public.empleada_activa() or public.es_staff()));
create policy ubicaciones_insert_staff on public.ubicaciones_portales
  for insert to authenticated
  with check (public.es_staff() and empresa_id = public.get_my_empresa());
create policy ubicaciones_update_staff on public.ubicaciones_portales
  for update to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa())
  with check (public.es_staff() and empresa_id = public.get_my_empresa());

-- Inspecciones
create policy inspecciones_cliente on public.inspecciones
  for select to authenticated
  using (empresa_id = public.get_my_empresa() and ubicacion_id in (select public.ubicaciones_del_cliente()));
create policy inspecciones_empleada_select on public.inspecciones
  for select to authenticated
  using (empresa_id = public.get_my_empresa() and public.es_empleada());
create policy inspecciones_empleada_insert on public.inspecciones
  for insert to authenticated
  with check (empleada_id = auth.uid() and public.empleada_activa() and empresa_id = public.get_my_empresa()
    and exists (select 1 from public.turnos t
                where t.empleada_id = auth.uid() and t.ubicacion_id = inspecciones.ubicacion_id));
create policy inspecciones_empleada_delete on public.inspecciones
  for delete to authenticated
  using (empleada_id = auth.uid() and public.empleada_activa() and empresa_id = public.get_my_empresa());
create policy inspecciones_staff on public.inspecciones
  for all to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa())
  with check (public.es_staff() and empresa_id = public.get_my_empresa());

create policy inspeccion_respuestas_cliente on public.inspeccion_respuestas
  for select to authenticated
  using (empresa_id = public.get_my_empresa() and inspeccion_id in (
    select i.id from public.inspecciones i where i.ubicacion_id in (select public.ubicaciones_del_cliente())));
create policy inspeccion_respuestas_empleada_insert on public.inspeccion_respuestas
  for insert to authenticated
  with check (public.empleada_activa() and empresa_id = public.get_my_empresa() and exists (
    select 1 from public.inspecciones i
    where i.id = inspeccion_respuestas.inspeccion_id and i.empleada_id = auth.uid()));
create policy inspeccion_respuestas_staff on public.inspeccion_respuestas
  for all to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa())
  with check (public.es_staff() and empresa_id = public.get_my_empresa());

create policy items_inspeccion_empleada on public.items_inspeccion
  for select to authenticated
  using (empresa_id = public.get_my_empresa() and activo = true and public.es_empleada());
create policy items_inspeccion_staff on public.items_inspeccion
  for all to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa())
  with check (public.es_staff() and empresa_id = public.get_my_empresa());

-- Fotos de fichaje (bucket privado "fichajes"): cada empleada sube a su carpeta; el staff lee
-- las carpetas de empleadas de su empresa.
create policy fotos_fichaje_insert_propia on storage.objects
  for insert to authenticated
  with check (bucket_id = 'fichajes'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.empleada_activa());
create policy fotos_fichaje_select on storage.objects
  for select to authenticated
  using (bucket_id = 'fichajes' and (
    (public.es_staff() and exists (
      select 1 from public.empleadas e
      where e.id::text = (storage.foldername(name))[1]
        and e.empresa_id = public.get_my_empresa()))
    or ((storage.foldername(name))[1] = auth.uid()::text and public.empleada_activa())));
