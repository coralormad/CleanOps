-- Fase 5: las fotos de fichajes solo se ven con sesion iniciada.
-- Ejecutar manualmente en el SQL Editor de Supabase, DESPUES de fase4_integridad_cuentas.sql. Idempotente.
-- A la vez hay que publicar el frontend que pide enlaces firmados: el anterior deja de mostrar las fotos.

begin;

update storage.buckets set public = false where id = 'fichajes';

-- Ver: la plantilla de gestion todas; cada empleada solo las de su carpeta (<su id>/archivo).
drop policy if exists fotos_fichajes_select on storage.objects;
create policy fotos_fichajes_select on storage.objects for select to authenticated
  using (bucket_id = 'fichajes');
drop policy if exists fotos_fichajes_insert on storage.objects;
create policy fotos_fichajes_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'fichajes');

-- Restrictivas: mandan sobre cualquier politica que ya existiera en el panel (tambien para anonimos).
drop policy if exists fotos_fichajes_ver on storage.objects;
create policy fotos_fichajes_ver on storage.objects as restrictive for select to public
  using (bucket_id <> 'fichajes' or public.es_staff()
         or (public.es_activa() and split_part(name, '/', 1) = auth.uid()::text));
drop policy if exists fotos_fichajes_subir on storage.objects;
create policy fotos_fichajes_subir on storage.objects as restrictive for insert to public
  with check (bucket_id <> 'fichajes'
              or (public.es_activa() and split_part(name, '/', 1) = auth.uid()::text));
drop policy if exists fotos_fichajes_modificar on storage.objects;
create policy fotos_fichajes_modificar on storage.objects as restrictive for update to public
  using (bucket_id <> 'fichajes') with check (bucket_id <> 'fichajes');
drop policy if exists fotos_fichajes_borrar on storage.objects;
create policy fotos_fichajes_borrar on storage.objects as restrictive for delete to public
  using (bucket_id <> 'fichajes');

-- anon necesita ejecutar las funciones usadas arriba (devuelven false sin sesion).
grant execute on function public.es_staff(), public.es_activa() to anon, authenticated;

commit;
