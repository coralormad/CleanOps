-- Fase 5 (fase A de la hoja de ruta): prueba de fichaje fiable.
-- Aplicar manualmente en el SQL Editor de Supabase. Idempotente.
-- Ejecutar DESPUES de supabase/sql/fase4_seguridad_f1.sql: este script vuelve a cerrar la insercion directa en
-- `fichajes` (f1 la dejaba abierta a la propia empleada) y sustituye sus politicas de fotos por las suyas.
-- Ejecutar ANTES de desplegar el frontend de este cambio: el frontend nuevo llama a registrar_fichaje()
-- y lee las fotos con URLs firmadas; el frontend antiguo dejara de poder insertar fichajes directamente.
--
-- Que hace:
--   1. es_activa() / es_staff() / get_my_rol(): ninguna cuenta desactivada conserva permisos de gestion.
--   2. registrar_fichaje(): el servidor calcula distancia, radio y estado; el cliente solo envia lo que capturo.
--   3. fichajes: las empleadas ya no insertan directamente; solo el staff (cierre manual) lo hace.
--   4. ubicaciones_portales: las politicas de escritura usan es_staff().
--   5. notificaciones: se limita quien puede insertar que, y los enlaces solo pueden ser internos.
--   6. Storage: bucket `fichajes` privado; cada empleada sube a su carpeta y el staff lo ve todo.
--
-- ANTES de ejecutar la parte 6, mira que politicas hay ya en el bucket (se crearon a mano en el panel):
--   select policyname, cmd, qual, with_check from pg_policies
--   where schemaname = 'storage' and tablename = 'objects';
-- Las politicas permisivas antiguas se suman a las nuevas (se combinan con OR): borra las que dejen leer
-- o subir a cualquier autenticada en el bucket `fichajes`.

-- ---------------------------------------------------------------
-- 1. Funciones de rol que respetan `activo`
-- ---------------------------------------------------------------
create or replace function public.es_activa()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.empleadas where id = auth.uid() and activo);
$$;

create or replace function public.es_staff()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.empleadas
    where id = auth.uid() and activo and rol in ('supervisor','gerencia')
  );
$$;

create or replace function public.get_my_rol()
returns public.rol_usuario
language sql stable security definer set search_path = public
as $$
  select rol from public.empleadas where id = auth.uid() and activo;
$$;

-- ---------------------------------------------------------------
-- 2. Fichaje validado en el servidor
-- ---------------------------------------------------------------
-- p_id: identificador generado por el cliente; si se reenvia (cola offline), no se duplica el fichaje.
-- p_fecha_dispositivo: hora del movil (puede ser anterior si fue offline); nunca se acepta una hora futura.
-- p_foto_ruta: ruta en el bucket `fichajes`; debe empezar por el id de la propia empleada.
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

  select * into v_ubicacion from public.ubicaciones_portales where codigo_qr = p_codigo_qr;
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

-- ---------------------------------------------------------------
-- 3. fichajes: sin insercion directa para empleadas; staff gestiona con es_staff()
-- ---------------------------------------------------------------
drop policy if exists fichajes_insert_propio_o_staff on public.fichajes;
drop policy if exists fichajes_insert_staff on public.fichajes;
create policy fichajes_insert_staff on public.fichajes
  for insert to authenticated
  with check (public.es_staff());

drop policy if exists fichajes_select_propio_o_staff on public.fichajes;
create policy fichajes_select_propio_o_staff on public.fichajes
  for select to authenticated
  using (empleada_id = auth.uid() or public.es_staff());

drop policy if exists fichajes_update_staff_only on public.fichajes;
create policy fichajes_update_staff_only on public.fichajes
  for update to authenticated
  using (public.es_staff()) with check (public.es_staff());

-- ---------------------------------------------------------------
-- 4. ubicaciones_portales: escritura solo para staff activo
-- ---------------------------------------------------------------
drop policy if exists ubicaciones_insert_staff on public.ubicaciones_portales;
create policy ubicaciones_insert_staff on public.ubicaciones_portales
  for insert to authenticated
  with check (public.es_staff());

drop policy if exists ubicaciones_update_staff on public.ubicaciones_portales;
create policy ubicaciones_update_staff on public.ubicaciones_portales
  for update to authenticated
  using (public.es_staff()) with check (public.es_staff());

-- ---------------------------------------------------------------
-- 5. notificaciones: quien puede insertar que
-- ---------------------------------------------------------------
-- Cualquier empleada activa puede avisar al staff (justificantes, reposicion); solo el staff avisa a una empleada.
-- El enlace, si existe, debe ser una ruta interna de la app (nada de URLs externas).
drop policy if exists notificaciones_insert_autenticados on public.notificaciones;
drop policy if exists notificaciones_insert on public.notificaciones;
create policy notificaciones_insert on public.notificaciones
  for insert to authenticated
  with check (
    public.es_activa()
    and (destino = 'staff' or (destino = 'empleada_especifica' and public.es_staff()))
    and (enlace is null or (enlace like '/%' and enlace not like '//%'))
  );

-- ---------------------------------------------------------------
-- 6. Storage: bucket de fotos privado
-- ---------------------------------------------------------------
-- Las fotos se guardan como ruta `<id_empleada>/<archivo>` y se leen con URLs firmadas (caducan en 1 hora).
update storage.buckets set public = false where id = 'fichajes';

-- Politicas de fotos de la fase 4 (F1): se sustituyen por las de abajo para no dejar duplicadas
drop policy if exists fotos_fichaje_insert_propia on storage.objects;
drop policy if exists fotos_fichaje_select on storage.objects;

drop policy if exists fichajes_fotos_insert_propias on storage.objects;
create policy fichajes_fotos_insert_propias on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'fichajes'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.es_activa()
  );

drop policy if exists fichajes_fotos_select on storage.objects;
create policy fichajes_fotos_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'fichajes'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.es_staff())
  );
