-- Fase 4 (F1): seguridad. Empleadas desactivadas sin acceso a datos y fotos de fichaje privadas.
-- Aplicar manualmente en el SQL Editor de Supabase, DESPUES de supabase/migrations/esquema_inicial.sql.
-- Es idempotente. No modifica datos existentes.
--
-- ORDEN DE DESPLIEGUE (importante):
--   1. Ejecutar este script.
--   2. En el dashboard de Supabase: Storage > bucket "fichajes" > marcarlo como PRIVADO (Public = off).
--      Sin este paso, cualquiera con la URL de una foto puede verla. Esta opcion no se puede
--      configurar desde el codigo del repo.
--   3. Desplegar el frontend (las fotos nuevas se guardan como ruta y se muestran con URL firmada).

-- Rol del usuario actual SOLO si la cuenta esta activa. Todas las politicas que usan get_my_rol() dejan de
-- conceder acceso a empleadas desactivadas.
create or replace function public.get_my_rol()
returns public.rol_usuario
language sql stable security definer
set search_path = public
as $$
  select rol from public.empleadas where id = auth.uid() and activo;
$$;

create or replace function public.empleada_activa()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.empleadas where id = auth.uid() and activo);
$$;

-- FICHAJES -------------------------------------------------------------------
drop policy if exists fichajes_insert_propio_o_staff on public.fichajes;
create policy fichajes_insert_propio_o_staff on public.fichajes
  for insert to authenticated
  with check (
    public.empleada_activa()
    and (
      empleada_id = auth.uid()
      or public.get_my_rol() in ('supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario)
    )
  );

drop policy if exists fichajes_select_propio_o_staff on public.fichajes;
create policy fichajes_select_propio_o_staff on public.fichajes
  for select to authenticated
  using (
    (empleada_id = auth.uid() and public.empleada_activa())
    or public.get_my_rol() in ('supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario)
  );

drop policy if exists fichajes_update_staff_only on public.fichajes;
create policy fichajes_update_staff_only on public.fichajes
  for update to authenticated
  using (public.get_my_rol() in ('supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario));

-- JUSTIFICANTES --------------------------------------------------------------
drop policy if exists justificantes_insert_propio on public.justificantes;
create policy justificantes_insert_propio on public.justificantes
  for insert to authenticated
  with check (empleada_id = auth.uid() and public.empleada_activa());

drop policy if exists justificantes_select_propio_o_staff on public.justificantes;
create policy justificantes_select_propio_o_staff on public.justificantes
  for select to authenticated
  using (
    (empleada_id = auth.uid() and public.empleada_activa())
    or public.get_my_rol() in ('supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario)
  );

drop policy if exists justificantes_delete_propio_pendiente on public.justificantes;
create policy justificantes_delete_propio_pendiente on public.justificantes
  for delete to authenticated
  using (empleada_id = auth.uid() and public.empleada_activa() and estado = 'pendiente'::public.estado_justificante);

-- TURNOS (solo lectura propia) -----------------------------------------------
drop policy if exists turnos_select_propio_o_staff on public.turnos;
create policy turnos_select_propio_o_staff on public.turnos
  for select to authenticated
  using (
    (empleada_id = auth.uid() and public.empleada_activa())
    or public.get_my_rol() in ('supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario)
  );

-- FOTOS DE FICHAJE (bucket "fichajes") ---------------------------------------
-- Las rutas tienen la forma <empleada_id>/<timestamp>.<ext>. Cada empleada solo sube y lee su carpeta;
-- el staff lee todas. Recordar: el bucket debe estar marcado como privado (paso 2 arriba).
drop policy if exists fotos_fichaje_insert_propia on storage.objects;
create policy fotos_fichaje_insert_propia on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'fichajes'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.empleada_activa()
  );

drop policy if exists fotos_fichaje_select on storage.objects;
create policy fotos_fichaje_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'fichajes'
    and (
      public.get_my_rol() in ('supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario)
      or ((storage.foldername(name))[1] = auth.uid()::text and public.empleada_activa())
    )
  );

-- OPCIONAL, SOLO CON AUTORIZACION EXPRESA: convertir las URLs publicas antiguas en rutas privadas.
-- Modifica datos reales. Revisar antes de ejecutar y hacer copia de seguridad de la tabla.
-- update public.fichajes
--   set foto_antes_url = substring(foto_antes_url from '/object/public/fichajes/(.+)$')
--   where foto_antes_url like '%/object/public/fichajes/%';
-- update public.fichajes
--   set foto_despues_url = substring(foto_despues_url from '/object/public/fichajes/(.+)$')
--   where foto_despues_url like '%/object/public/fichajes/%';
