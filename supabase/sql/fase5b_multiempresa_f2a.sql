-- Fase 5b (F2a): multiempresa, adaptada a la base de main (fases 4 a 6 y registrar_fichaje).
-- Aplicar manualmente en el SQL Editor de Supabase, DESPUES de: fase4_seguridad_f1, fase4_rentabilidad,
-- fase5_prueba_fiable, fase5_calidad_inspecciones y fase6_portal_cliente. Es el ULTIMO script de la cadena.
-- Es idempotente. ATENCION: el paso 2 asigna TODOS los datos actuales a la empresa inicial "Vite Servicios"
-- (autorizado). Ejecutar en una ventana de poco trafico: los ALTER TABLE toman bloqueos.
--
-- Requisito de codigo: crear-empleada y crear-cliente (service role) deben enviar empresa_id explicitamente.

-- 1. Empresas ------------------------------------------------------------------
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

-- 2. empresa_id en las tablas de negocio -----------------------------------------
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

-- 3. Funciones (despues de las columnas: las funciones SQL validan sus tablas al crearse) -----
-- Empresa del usuario: empleada activa, o cliente (por su acceso). Cuentas desactivadas: null.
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

-- Empleada activa (en fase6 se definia sin comprobar activo: aqui se corrige)
create or replace function public.es_empleada()
returns boolean
language sql stable security definer
set search_path = public
as $$ select public.empleada_activa() $$;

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

-- 4. Asignacion automatica y proteccion de empresa_id -----------------------------
-- INSERT sin empresa_id: se toma la del usuario. UPDATE: empresa_id no se puede cambiar.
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
-- y se crean las nuevas (las de main, con el filtro de empresa). Asi no queda ninguna politica
-- antigua permisiva sumandose por OR.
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

-- Clientes: acceso y contratos (solo staff de su empresa)
create policy cliente_accesos_propio on public.cliente_accesos
  for select to authenticated
  using (usuario_id = auth.uid());
create policy cliente_accesos_staff on public.cliente_accesos
  for all to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa())
  with check (public.es_staff() and empresa_id = public.get_my_empresa());

create policy contratos_staff_all on public.contratos
  for all to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa())
  with check (public.es_staff() and empresa_id = public.get_my_empresa());

-- Cuestionarios de salida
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
create policy cliente_select on public.empleadas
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

-- Fichajes: las empleadas NO insertan directamente; fichan con registrar_fichaje (main).
-- El staff solo inserta en su empresa, con ubicacion y empleada de esa misma empresa.
create policy fichajes_insert_staff on public.fichajes
  for insert to authenticated
  with check (public.es_staff() and empresa_id = public.get_my_empresa()
    and exists (select 1 from public.ubicaciones_portales u
                where u.id = fichajes.ubicacion_id and u.empresa_id = public.get_my_empresa())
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

-- Notificaciones: cualquier empleada activa avisa al staff; solo el staff avisa a una empleada
-- (regla de main) y el enlace debe ser una ruta interna.
create policy notificaciones_insert on public.notificaciones
  for insert to authenticated
  with check (
    empresa_id = public.get_my_empresa()
    and public.es_activa()
    and (destino = 'staff' or (destino = 'empleada_especifica' and public.es_staff()))
    and (enlace is null or (enlace like '/%' and enlace not like '//%'))
  );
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

create policy productos_ubicacion_empleada on public.productos_ubicacion
  for select to authenticated
  using (empresa_id = public.get_my_empresa() and public.es_empleada());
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
  using (empresa_id = public.get_my_empresa() and ubicacion_id in (select public.ubicaciones_del_cliente()));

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

-- Ubicaciones (main: escritura solo staff; lectura de la propia empresa)
create policy cliente_select on public.ubicaciones_portales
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

-- Calidad e inspecciones
create policy cliente_select on public.inspecciones
  for select to authenticated
  using (empresa_id = public.get_my_empresa() and ubicacion_id in (select public.ubicaciones_del_cliente()));
create policy empleada_select on public.inspecciones
  for select to authenticated
  using (empresa_id = public.get_my_empresa() and public.es_empleada());
create policy empleada_insert on public.inspecciones
  for insert to authenticated
  with check (empleada_id = auth.uid() and public.empleada_activa() and empresa_id = public.get_my_empresa()
    and exists (select 1 from public.turnos t
                where t.empleada_id = auth.uid() and t.ubicacion_id = inspecciones.ubicacion_id));
create policy empleada_delete on public.inspecciones
  for delete to authenticated
  using (empleada_id = auth.uid() and public.empleada_activa() and empresa_id = public.get_my_empresa());
create policy staff_all on public.inspecciones
  for all to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa())
  with check (public.es_staff() and empresa_id = public.get_my_empresa());

create policy cliente_select on public.inspeccion_respuestas
  for select to authenticated
  using (empresa_id = public.get_my_empresa() and inspeccion_id in (
    select i.id from public.inspecciones i where i.ubicacion_id in (select public.ubicaciones_del_cliente())));
create policy empleada_insert on public.inspeccion_respuestas
  for insert to authenticated
  with check (public.empleada_activa() and empresa_id = public.get_my_empresa() and exists (
    select 1 from public.inspecciones i
    where i.id = inspeccion_respuestas.inspeccion_id and i.empleada_id = auth.uid()));
create policy staff_all on public.inspeccion_respuestas
  for all to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa())
  with check (public.es_staff() and empresa_id = public.get_my_empresa());

create policy empleada_select on public.items_inspeccion
  for select to authenticated
  using (empresa_id = public.get_my_empresa() and activo = true and public.es_empleada());
create policy staff_all on public.items_inspeccion
  for all to authenticated
  using (public.es_staff() and empresa_id = public.get_my_empresa())
  with check (public.es_staff() and empresa_id = public.get_my_empresa());

-- Storage (bucket privado "fichajes"; la fase 4 y la fase 5 lo dejaron en public=false)
-- Fotos de fichaje: cada empleada sube a su carpeta; el staff lee las de su empresa.
create policy fichajes_fotos_insert_propias on storage.objects
  for insert to authenticated
  with check (bucket_id = 'fichajes'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.es_activa());
create policy fichajes_fotos_select on storage.objects
  for select to authenticated
  using (bucket_id = 'fichajes' and (
    (public.es_staff() and exists (
      select 1 from public.empleadas e
      where e.id::text = (storage.foldername(name))[1]
        and e.empresa_id = public.get_my_empresa()))
    or ((storage.foldername(name))[1] = auth.uid()::text and public.es_activa())));
-- Fotos de inspeccion: el cliente solo lee las de sus edificios (definicion de fase6, sin cambios)
create policy cliente_fotos_inspeccion on storage.objects for select to authenticated
  using (
    bucket_id = 'fichajes'
    and name in (
      select r.foto_url from public.inspeccion_respuestas r
      join public.inspecciones i on i.id = r.inspeccion_id
      where i.ubicacion_id in (select public.ubicaciones_del_cliente())
    )
  );

-- 6. registrar_fichaje (de fase5_prueba_fiable) con UNA diferencia: la ubicacion se busca
-- solo dentro de la empresa del usuario. Sin esto, una empleada podria fichar con el QR de otra empresa.
-- El resto del cuerpo es identico al de main; el insert toma empresa_id de la ubicacion (trigger).
create or replace function public.registrar_fichaje(
  p_codigo_qr         text,
  p_tipo              public.tipo_fichaje,
  p_latitud           double precision default null,
  p_longitud          double precision default null,
  p_fecha_dispositivo timestamptz      default null,
  p_foto_ruta         text             default null,
  p_id                uuid             default null
)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  v_uid        uuid := auth.uid();
  v_ubicacion  public.ubicaciones_portales%rowtype;
  v_nombre     text;
  v_existente  public.fichajes%rowtype;
  v_distancia  double precision := null;
  v_dentro     boolean := null;
  v_metodo     public.metodo_fichaje := 'qr_sin_gps';
  v_lat        double precision := p_latitud;
  v_lon        double precision := p_longitud;
  v_fecha      timestamptz;
  v_id         uuid;
  v_a          double precision;
begin
  if v_uid is null then
    raise exception 'No autenticada' using errcode = '28000';
  end if;

  select nombre_completo into v_nombre
  from public.empleadas where id = v_uid and activo;
  if not found then
    raise exception 'Cuenta desactivada o sin perfil' using errcode = '42501';
  end if;

  select * into v_ubicacion from public.ubicaciones_portales where codigo_qr = p_codigo_qr and empresa_id = public.get_my_empresa();
  if not found then
    raise exception 'Codigo QR no reconocido' using errcode = 'P0002';
  end if;

  -- Reenvio de un fichaje ya guardado: se devuelve tal cual, sin duplicar ni volver a avisar.
  if p_id is not null then
    select * into v_existente from public.fichajes where id = p_id;
    if found then
      if v_existente.empleada_id <> v_uid then
        raise exception 'Identificador de fichaje ya usado' using errcode = '42501';
      end if;
      return jsonb_build_object(
        'id', v_existente.id,
        'ubicacion_id', v_ubicacion.id,
        'ubicacion_nombre', v_ubicacion.nombre,
        'distancia_metros', v_existente.distancia_metros,
        'dentro_del_radio', v_existente.dentro_del_radio,
        'metodo', v_existente.metodo,
        'duplicado', true
      );
    end if;
  end if;

  if p_foto_ruta is not null and position(v_uid::text || '/' in p_foto_ruta) <> 1 then
    raise exception 'Ruta de foto no valida' using errcode = '42501';
  end if;

  -- Coordenadas: o vienen las dos y son validas, o se tratan como "sin GPS".
  if v_lat is null or v_lon is null
     or v_lat not between -90 and 90 or v_lon not between -180 and 180 then
    v_lat := null;
    v_lon := null;
  end if;

  if v_lat is not null then
    -- Haversine; radio medio de la Tierra 6371000 m, igual que el calculo antiguo del cliente.
    v_a := power(sin(radians(v_ubicacion.latitud - v_lat) / 2), 2)
         + cos(radians(v_lat)) * cos(radians(v_ubicacion.latitud))
         * power(sin(radians(v_ubicacion.longitud - v_lon) / 2), 2);
    v_distancia := 2 * 6371000 * asin(sqrt(least(1, greatest(0, v_a))));
    v_dentro := v_distancia <= v_ubicacion.radio_geofence_metros;
    v_metodo := 'qr_geo';
  end if;

  v_fecha := least(coalesce(p_fecha_dispositivo, now()), now());

  insert into public.fichajes (
    id, empleada_id, ubicacion_id, tipo, metodo,
    latitud_capturada, longitud_capturada, distancia_metros, dentro_del_radio,
    foto_antes_url, foto_despues_url,
    fecha_hora_dispositivo, fecha_hora_servidor, estado_sincronizacion
  ) values (
    coalesce(p_id, gen_random_uuid()), v_uid, v_ubicacion.id, p_tipo, v_metodo,
    v_lat, v_lon, v_distancia, v_dentro,
    case when p_tipo = 'entrada' then p_foto_ruta end,
    case when p_tipo = 'salida' then p_foto_ruta end,
    v_fecha, now(), 'sincronizado'
  ) returning id into v_id;

  -- El aviso al staff lo genera el servidor: el cliente no puede omitirlo ni falsearlo.
  if v_dentro = false then
    insert into public.notificaciones (destino, mensaje, enlace)
    values (
      'staff',
      v_nombre || ' ficho fuera del radio esperado en ' || v_ubicacion.nombre
        || ' (' || round(v_distancia)::text || 'm)',
      '/admin/fichajes'
    );
  end if;

  return jsonb_build_object(
    'id', v_id,
    'ubicacion_id', v_ubicacion.id,
    'ubicacion_nombre', v_ubicacion.nombre,
    'distancia_metros', v_distancia,
    'dentro_del_radio', v_dentro,
    'metodo', v_metodo,
    'duplicado', false
  );
end;
$$;

revoke all on function public.registrar_fichaje(text, public.tipo_fichaje, double precision, double precision, timestamptz, text, uuid) from public;


grant execute on function public.registrar_fichaje(text, public.tipo_fichaje, double precision, double precision, timestamptz, text, uuid) to authenticated;
