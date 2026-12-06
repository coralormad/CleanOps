--
-- PostgreSQL database dump
--

-- Dumped from database version 17.6
-- Dumped by pg_dump version 17.10

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

--
-- Name: destino_notificacion; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.destino_notificacion AS ENUM (
    'empleada_especifica',
    'staff'
);

--
-- Name: estado_justificante; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_justificante AS ENUM (
    'pendiente',
    'aprobado',
    'rechazado'
);

--
-- Name: estado_revision; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_revision AS ENUM (
    'pendiente',
    'aprobado',
    'rechazado'
);

--
-- Name: estado_sync; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_sync AS ENUM (
    'sincronizado',
    'pendiente',
    'error'
);

--
-- Name: metodo_fichaje; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.metodo_fichaje AS ENUM (
    'qr_geo',
    'qr_sin_gps',
    'manual_supervisor'
);

--
-- Name: rol_usuario; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.rol_usuario AS ENUM (
    'empleada',
    'supervisor',
    'gerencia'
);

--
-- Name: tipo_fichaje; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tipo_fichaje AS ENUM (
    'entrada',
    'salida'
);

--
-- Name: tipo_justificante; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tipo_justificante AS ENUM (
    'vacaciones',
    'baja_medica',
    'asuntos_propios',
    'otro'
);

--
-- Name: get_emails_empleadas(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_emails_empleadas() RETURNS TABLE(id uuid, email text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select e.id, u.email::text
  from public.empleadas e
  join auth.users u on u.id = e.id
  where public.get_my_rol() in ('supervisor', 'gerencia');
$$;

--
-- Name: get_my_rol(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_my_rol() RETURNS public.rol_usuario
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  select rol from public.empleadas where id = auth.uid();
$$;

--
-- Name: rls_auto_enable(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.rls_auto_enable() RETURNS event_trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'pg_catalog'
    AS $$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$$;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: empleadas; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.empleadas (
    id uuid NOT NULL,
    nombre_completo text NOT NULL,
    rol public.rol_usuario DEFAULT 'empleada'::public.rol_usuario NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    activo boolean DEFAULT true NOT NULL
);

--
-- Name: TABLE empleadas; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON TABLE public.empleadas IS 'Perfil de cada persona en la plataforma, vinculado a su cuenta de autenticación';

--
-- Name: fichajes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.fichajes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    empleada_id uuid NOT NULL,
    ubicacion_id uuid NOT NULL,
    tipo public.tipo_fichaje NOT NULL,
    metodo public.metodo_fichaje NOT NULL,
    latitud_capturada double precision,
    longitud_capturada double precision,
    distancia_metros double precision,
    dentro_del_radio boolean,
    foto_antes_url text,
    foto_despues_url text,
    fecha_hora_dispositivo timestamp with time zone NOT NULL,
    fecha_hora_servidor timestamp with time zone DEFAULT now() NOT NULL,
    estado_sincronizacion public.estado_sync DEFAULT 'sincronizado'::public.estado_sync NOT NULL,
    estado_revision public.estado_revision DEFAULT 'pendiente'::public.estado_revision NOT NULL,
    revisado_por uuid,
    revisado_en timestamp with time zone
);

--
-- Name: COLUMN fichajes.fecha_hora_dispositivo; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.fichajes.fecha_hora_dispositivo IS 'Hora capturada en el móvil; puede diferir del servidor si el fichaje fue offline';

--
-- Name: justificantes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.justificantes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    empleada_id uuid NOT NULL,
    tipo public.tipo_justificante NOT NULL,
    fecha_inicio date NOT NULL,
    fecha_fin date NOT NULL,
    motivo text,
    estado public.estado_justificante DEFAULT 'pendiente'::public.estado_justificante NOT NULL,
    revisado_por uuid,
    revisado_en timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT justificantes_fechas_validas CHECK ((fecha_fin >= fecha_inicio))
);

--
-- Name: notificaciones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notificaciones (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    destino public.destino_notificacion NOT NULL,
    destinatario_id uuid,
    mensaje text NOT NULL,
    enlace text,
    leida boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: turnos; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.turnos (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    empleada_id uuid NOT NULL,
    ubicacion_id uuid NOT NULL,
    dia_semana smallint NOT NULL,
    hora_inicio time without time zone NOT NULL,
    hora_fin time without time zone NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT turnos_dia_semana_check CHECK (((dia_semana >= 1) AND (dia_semana <= 7))),
    CONSTRAINT turnos_horario_valido CHECK ((hora_fin > hora_inicio))
);

--
-- Name: ubicaciones_portales; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ubicaciones_portales (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    nombre text NOT NULL,
    direccion text,
    latitud double precision NOT NULL,
    longitud double precision NOT NULL,
    radio_geofence_metros integer DEFAULT 75 NOT NULL,
    codigo_qr text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

--
-- Name: COLUMN ubicaciones_portales.codigo_qr; Type: COMMENT; Schema: public; Owner: -
--

COMMENT ON COLUMN public.ubicaciones_portales.codigo_qr IS 'Identificador único codificado en el QR físico pegado en el portal';

--
-- Name: empleadas empleadas_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.empleadas
    ADD CONSTRAINT empleadas_pkey PRIMARY KEY (id);

--
-- Name: fichajes fichajes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fichajes
    ADD CONSTRAINT fichajes_pkey PRIMARY KEY (id);

--
-- Name: justificantes justificantes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.justificantes
    ADD CONSTRAINT justificantes_pkey PRIMARY KEY (id);

--
-- Name: notificaciones notificaciones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notificaciones
    ADD CONSTRAINT notificaciones_pkey PRIMARY KEY (id);

--
-- Name: turnos turnos_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.turnos
    ADD CONSTRAINT turnos_pkey PRIMARY KEY (id);

--
-- Name: ubicaciones_portales ubicaciones_portales_codigo_qr_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ubicaciones_portales
    ADD CONSTRAINT ubicaciones_portales_codigo_qr_key UNIQUE (codigo_qr);

--
-- Name: ubicaciones_portales ubicaciones_portales_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ubicaciones_portales
    ADD CONSTRAINT ubicaciones_portales_pkey PRIMARY KEY (id);

--
-- Name: idx_fichajes_empleada; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_fichajes_empleada ON public.fichajes USING btree (empleada_id, fecha_hora_dispositivo);

--
-- Name: idx_fichajes_ubicacion; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_fichajes_ubicacion ON public.fichajes USING btree (ubicacion_id, fecha_hora_dispositivo);

--
-- Name: empleadas empleadas_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.empleadas
    ADD CONSTRAINT empleadas_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

--
-- Name: fichajes fichajes_empleada_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fichajes
    ADD CONSTRAINT fichajes_empleada_id_fkey FOREIGN KEY (empleada_id) REFERENCES public.empleadas(id) ON DELETE CASCADE;

--
-- Name: fichajes fichajes_revisado_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fichajes
    ADD CONSTRAINT fichajes_revisado_por_fkey FOREIGN KEY (revisado_por) REFERENCES public.empleadas(id);

--
-- Name: fichajes fichajes_ubicacion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.fichajes
    ADD CONSTRAINT fichajes_ubicacion_id_fkey FOREIGN KEY (ubicacion_id) REFERENCES public.ubicaciones_portales(id) ON DELETE CASCADE;

--
-- Name: justificantes justificantes_empleada_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.justificantes
    ADD CONSTRAINT justificantes_empleada_id_fkey FOREIGN KEY (empleada_id) REFERENCES public.empleadas(id) ON DELETE CASCADE;

--
-- Name: justificantes justificantes_revisado_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.justificantes
    ADD CONSTRAINT justificantes_revisado_por_fkey FOREIGN KEY (revisado_por) REFERENCES public.empleadas(id);

--
-- Name: notificaciones notificaciones_destinatario_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notificaciones
    ADD CONSTRAINT notificaciones_destinatario_id_fkey FOREIGN KEY (destinatario_id) REFERENCES public.empleadas(id) ON DELETE CASCADE;

--
-- Name: turnos turnos_empleada_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.turnos
    ADD CONSTRAINT turnos_empleada_id_fkey FOREIGN KEY (empleada_id) REFERENCES public.empleadas(id) ON DELETE CASCADE;

--
-- Name: turnos turnos_ubicacion_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.turnos
    ADD CONSTRAINT turnos_ubicacion_id_fkey FOREIGN KEY (ubicacion_id) REFERENCES public.ubicaciones_portales(id) ON DELETE CASCADE;

--
-- Name: empleadas; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.empleadas ENABLE ROW LEVEL SECURITY;

--
-- Name: empleadas empleadas_select_propio_o_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY empleadas_select_propio_o_staff ON public.empleadas FOR SELECT USING (((id = auth.uid()) OR (public.get_my_rol() = ANY (ARRAY['supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario]))));

--
-- Name: empleadas empleadas_update_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY empleadas_update_staff ON public.empleadas FOR UPDATE USING ((public.get_my_rol() = ANY (ARRAY['supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario]))) WITH CHECK ((public.get_my_rol() = ANY (ARRAY['supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario])));

--
-- Name: fichajes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.fichajes ENABLE ROW LEVEL SECURITY;

--
-- Name: fichajes fichajes_insert_propio_o_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY fichajes_insert_propio_o_staff ON public.fichajes FOR INSERT TO authenticated WITH CHECK (((empleada_id = auth.uid()) OR (public.get_my_rol() = ANY (ARRAY['supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario]))));

--
-- Name: fichajes fichajes_select_propio_o_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY fichajes_select_propio_o_staff ON public.fichajes FOR SELECT USING (((empleada_id = auth.uid()) OR (EXISTS ( SELECT 1
   FROM public.empleadas e
  WHERE ((e.id = auth.uid()) AND (e.rol = ANY (ARRAY['supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario])))))));

--
-- Name: fichajes fichajes_update_staff_only; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY fichajes_update_staff_only ON public.fichajes FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM public.empleadas e
  WHERE ((e.id = auth.uid()) AND (e.rol = ANY (ARRAY['supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario]))))));

--
-- Name: justificantes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.justificantes ENABLE ROW LEVEL SECURITY;

--
-- Name: justificantes justificantes_delete_propio_pendiente; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY justificantes_delete_propio_pendiente ON public.justificantes FOR DELETE USING (((empleada_id = auth.uid()) AND (estado = 'pendiente'::public.estado_justificante)));

--
-- Name: justificantes justificantes_insert_propio; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY justificantes_insert_propio ON public.justificantes FOR INSERT WITH CHECK ((empleada_id = auth.uid()));

--
-- Name: justificantes justificantes_select_propio_o_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY justificantes_select_propio_o_staff ON public.justificantes FOR SELECT USING (((empleada_id = auth.uid()) OR (public.get_my_rol() = ANY (ARRAY['supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario]))));

--
-- Name: justificantes justificantes_update_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY justificantes_update_staff ON public.justificantes FOR UPDATE USING ((public.get_my_rol() = ANY (ARRAY['supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario])));

--
-- Name: notificaciones; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notificaciones ENABLE ROW LEVEL SECURITY;

--
-- Name: notificaciones notificaciones_insert_autenticados; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY notificaciones_insert_autenticados ON public.notificaciones FOR INSERT WITH CHECK ((auth.role() = 'authenticated'::text));

--
-- Name: notificaciones notificaciones_select_propias; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY notificaciones_select_propias ON public.notificaciones FOR SELECT USING ((((destino = 'empleada_especifica'::public.destino_notificacion) AND (destinatario_id = auth.uid())) OR ((destino = 'staff'::public.destino_notificacion) AND (public.get_my_rol() = ANY (ARRAY['supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario])))));

--
-- Name: notificaciones notificaciones_update_propias; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY notificaciones_update_propias ON public.notificaciones FOR UPDATE USING ((((destino = 'empleada_especifica'::public.destino_notificacion) AND (destinatario_id = auth.uid())) OR ((destino = 'staff'::public.destino_notificacion) AND (public.get_my_rol() = ANY (ARRAY['supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario])))));

--
-- Name: turnos; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.turnos ENABLE ROW LEVEL SECURITY;

--
-- Name: turnos turnos_delete_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY turnos_delete_staff ON public.turnos FOR DELETE USING ((public.get_my_rol() = ANY (ARRAY['supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario])));

--
-- Name: turnos turnos_insert_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY turnos_insert_staff ON public.turnos FOR INSERT WITH CHECK ((public.get_my_rol() = ANY (ARRAY['supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario])));

--
-- Name: turnos turnos_select_propio_o_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY turnos_select_propio_o_staff ON public.turnos FOR SELECT USING (((empleada_id = auth.uid()) OR (public.get_my_rol() = ANY (ARRAY['supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario]))));

--
-- Name: turnos turnos_update_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY turnos_update_staff ON public.turnos FOR UPDATE USING ((public.get_my_rol() = ANY (ARRAY['supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario])));

--
-- Name: ubicaciones_portales ubicaciones_insert_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ubicaciones_insert_staff ON public.ubicaciones_portales FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM public.empleadas e
  WHERE ((e.id = auth.uid()) AND (e.rol = ANY (ARRAY['supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario]))))));

--
-- Name: ubicaciones_portales; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ubicaciones_portales ENABLE ROW LEVEL SECURITY;

--
-- Name: ubicaciones_portales ubicaciones_select_autenticados; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ubicaciones_select_autenticados ON public.ubicaciones_portales FOR SELECT USING ((auth.role() = 'authenticated'::text));

--
-- Name: ubicaciones_portales ubicaciones_update_staff; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY ubicaciones_update_staff ON public.ubicaciones_portales FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM public.empleadas e
  WHERE ((e.id = auth.uid()) AND (e.rol = ANY (ARRAY['supervisor'::public.rol_usuario, 'gerencia'::public.rol_usuario]))))));

--
-- PostgreSQL database dump complete
--


--
-- Extras que el volcado no incluye
--

-- Activa RLS automaticamente en tablas nuevas de public
CREATE EVENT TRIGGER rls_auto_enable ON ddl_command_end
  WHEN TAG IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
  EXECUTE FUNCTION public.rls_auto_enable();

-- Bucket publico para las fotos de fichaje (el frontend usa getPublicUrl)
INSERT INTO storage.buckets (id, name, public)
VALUES ('fichajes', 'fichajes', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY fichajes_fotos_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'fichajes');

CREATE POLICY fichajes_fotos_select ON storage.objects
  FOR SELECT USING (bucket_id = 'fichajes');
