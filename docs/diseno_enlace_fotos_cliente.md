# Diseño: enlace con token para fotos del cliente

Estado: **borrador de diseño, sin implementar**. Revisar antes de tocar código.

## 1. Objetivo

El staff genera un enlace para un fichaje concreto. El cliente lo abre, sube fotos **sin registrarse** y cada foto queda con la hora de recepción fijada por el servidor. La entrada y la salida de la trabajadora vienen de `registrar_fichaje` (hora del servidor), nunca del móvil.

## 2. Flujo

1. Supervisor abre un fichaje en `/admin/fichajes` y pulsa **Enlace para el cliente**.
2. Edge Function `crear-enlace-fotos` (service role) genera un token, guarda solo su hash y devuelve la URL una vez.
3. El supervisor copia la URL y la envía al cliente por su propio medio (el enlace no se manda desde la app).
4. El cliente abre `/fotos/<token>`, ve el nombre del edificio y la fecha del servicio, y sube hasta N fotos.
5. Edge Function `subir-foto-cliente` valida el token, guarda la foto y registra la hora de recepción.
6. El supervisor ve las fotos junto al fichaje, con la marca "recibida el … (servidor)".

## 3. Token

- 32 bytes aleatorios (`crypto.getRandomValues`), codificados en base64url.
- En base de datos solo se guarda `SHA-256(token)`. Sin el token original no se puede recuperar.
- Caducidad por defecto: 72 h. Revocable por el staff.
- Un token sirve para un solo fichaje y solo puede subir fotos a ese fichaje.

### Tabla `enlaces_fotos_cliente`

| columna | tipo | notas |
|---|---|---|
| id | uuid pk | |
| empresa_id | uuid not null | trigger `asignar_empresa` (F2a) |
| fichaje_id | uuid not null | fichaje de la misma empresa |
| token_hash | text unique not null | SHA-256 en hex |
| creado_por | uuid | staff que lo generó |
| creado_en | timestamptz default now() | |
| expira_en | timestamptz not null | creado_en + 72 h |
| revocado_en | timestamptz | null si activo |
| max_fotos | int default 10 | |
| fotos_subidas | int default 0 | |

RLS: solo staff de la misma empresa lee y revoca. Ningún acceso anónimo directo: el acceso público pasa por la Edge Function.

## 4. Subida

Edge Function `subir-foto-cliente` (pública, sin JWT de usuario, con el token en la ruta):

- Busca el enlace por hash. Rechaza si no existe, está caducado, revocado o agotado (`fotos_subidas >= max_fotos`).
- Comparación del hash sin atajos de tiempo (`timingSafeEqual` sobre bytes).
- Acepta solo `image/jpeg`, `image/png`, `image/webp`. Verifica la firma del archivo (bytes mágicos), no solo el `Content-Type`.
- Tamaño máximo 5 MB por foto.
- Límite de frecuencia por token (p. ej. 10 subidas por hora).
- Guarda en bucket **privado nuevo** `fotos-cliente`, ruta `<empresa_id>/<fichaje_id>/<uuid>.<ext>`.
- Inserta en `fotos_cliente`: `id`, `empresa_id`, `fichaje_id`, `enlace_id`, `storage_path`, `sha256` del archivo, `recibida_en = now()` (hora del servidor), `nombre_remitente` opcional, `descripcion` opcional.
- Incrementa `fotos_subidas` en la misma transacción.
- No se guarda la IP en claro. Si hace falta para abuso, solo un hash con sal.

### Marca de tiempo

- `recibida_en` la pone el servidor. Ningún campo de la petición puede sobrescribirlo.
- La fecha de captura (EXIF) puede guardarse como dato informativo, marcado como "no verificado".
- Entrada y salida vienen de `fichajes` (`fecha_hora_servidor`, `tipo`). Así la evidencia es la hora que el servidor registró.

## 5. Lectura

- Staff: en el detalle del fichaje, lista de fotos con URL firmada de 1 h (mismo patrón que `obtenerUrlFoto`). Nunca `getPublicUrl`.
- Cliente: no lee nada de la base de datos. La página de subida solo muestra edificio, fecha del servicio y la lista de sus propias fotos ya subidas, a través de la función.

## 6. Qué ve el cliente y qué no (decisión legal pendiente)

Por defecto, el cliente **no ve** el nombre ni la hora de la trabajadora. Mostrar entrada y salida es una decisión que implica datos personales de la trabajadora. Antes de activarlo hace falta:

- Base legal y aviso a las trabajadoras.
- Revisión de un abogado.
- Un ajuste por empresa que lo active (no un valor fijo).

## 7. Seguridad y abuso

- Token solo en la URL del enlace; no se registra en logs de la función.
- CORS de la función limitado al dominio de la app.
- Revocación inmediata desde la app.
- Sin enlaces permanentes: la caducidad es obligatoria.

## 8. Privacidad (RGPD)

- Aviso visible en la página de subida: quién trata los datos, finalidad, plazo de conservación y contacto.
- Retención configurable por empresa (propuesta: 12 meses) y borrado automático posterior.
- Encargo de tratamiento con cada empresa cliente de CleanOps.
- Texto del aviso: borrador para revisión legal.

## 9. Cambios previstos

- Script nuevo `supabase/sql/fase7_fotos_cliente.sql`, después de `fase6_portal_cliente.sql` y `fase6_integridad_cuentas.sql`. Idempotente, con RLS y trigger de empresa.
- Bucket `fotos-cliente`: **privado**, creado por ti en el dashboard. No se crea por SQL.
- Edge Functions: `crear-enlace-fotos` y `subir-foto-cliente`.
- Frontend: ruta pública `/fotos/:token` en `App.tsx`; hook `useEnlacesFotosCliente` para el staff; botón en `FichajesPage`.
- Tests: casos de token caducado, revocado, agotado, tipo de archivo falso, tamaño excedido y fichaje de otra empresa.

## 10. Decisiones abiertas

1. ~~¿Enviar el enlace desde la app o que el supervisor lo copie?~~ **Resuelto: lo copia el supervisor.**
2. ~~¿Mostrar entrada y salida al cliente?~~ **Resuelto: no.** El cliente no ve horas ni datos de la trabajadora.
3. Caducidad y número de fotos por defecto.
4. Plazo de conservación de las fotos.

## 11. Fases propuestas

- **F7a:** script SQL, bucket y Edge Functions, con pruebas.
- **F7b:** pantalla de subida y botón en fichajes.
- **F7c:** aviso legal y ajustes por empresa, tras la revisión del abogado.
