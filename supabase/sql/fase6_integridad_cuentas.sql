-- Fase 6: conservar los fichajes y cortar el acceso a las cuentas inactivas.
-- Ejecutar manualmente en el SQL Editor de Supabase, DESPUES de todos los demas scripts (fase5_prueba_fiable.sql incluido). Idempotente.
-- Si se crea una tabla nueva mas adelante, volver a ejecutarlo para protegerla.

begin;

-- 1. Borrar una empleada o un portal con fichajes pasa a dar error (antes los borraba en cascada).
--    Para dar de baja a alguien: empleadas.activo = false.
alter table public.fichajes drop constraint if exists fichajes_empleada_id_fkey;
alter table public.fichajes add constraint fichajes_empleada_id_fkey
  foreign key (empleada_id) references public.empleadas(id) on delete restrict;

alter table public.fichajes drop constraint if exists fichajes_ubicacion_id_fkey;
alter table public.fichajes add constraint fichajes_ubicacion_id_fkey
  foreign key (ubicacion_id) references public.ubicaciones_portales(id) on delete restrict;

-- 2. Cuentas inactivas.
create or replace function public.es_activa()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.empleadas where id = auth.uid() and activo);
$$;

-- Sin rol si esta inactiva (afecta tambien a get_emails_empleadas).
create or replace function public.get_my_rol()
returns public.rol_usuario language sql stable security definer set search_path = public
as $$
  select rol from public.empleadas where id = auth.uid() and activo;
$$;

-- Politica restrictiva: se suma (AND) a las que ya tenga cada tabla.
do $$
declare t record;
begin
  for t in
    select tablename from pg_tables
    where schemaname = 'public' and tablename <> 'empleadas'
  loop
    execute format('alter table public.%I enable row level security', t.tablename);
    execute format('drop policy if exists solo_cuentas_activas on public.%I', t.tablename);
    execute format(
      'create policy solo_cuentas_activas on public.%I as restrictive for all to authenticated '
      'using (public.es_activa()) with check (public.es_activa())', t.tablename);
  end loop;
end $$;

-- empleadas: una cuenta inactiva solo puede leer su propia ficha (la app la usa para cerrar la sesion).
drop policy if exists activas_select on public.empleadas;
create policy activas_select on public.empleadas as restrictive for select to authenticated
  using (id = auth.uid() or public.es_activa());
drop policy if exists activas_update on public.empleadas;
create policy activas_update on public.empleadas as restrictive for update to authenticated
  using (public.es_activa()) with check (public.es_activa());

-- Fotos (Storage).
drop policy if exists solo_cuentas_activas on storage.objects;
create policy solo_cuentas_activas on storage.objects as restrictive for all to authenticated
  using (public.es_activa()) with check (public.es_activa());

commit;
