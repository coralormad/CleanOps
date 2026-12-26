import { createClient } from 'npm:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

// Crea la cuenta de un cliente (acceso de solo lectura a los edificios de su contrato). Solo supervisor/gerencia.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!

    const clienteSolicitante = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    })
    const { data: userData, error: userError } = await clienteSolicitante.auth.getUser()
    if (userError || !userData.user) return json({ error: 'No autenticada' }, 401)

    const clienteAdmin = createClient(supabaseUrl, serviceRoleKey)
    const { data: perfilSolicitante } = await clienteAdmin.from('empleadas').select('rol, empresa_id, activo').eq('id', userData.user.id).single()
    if (!perfilSolicitante || !perfilSolicitante.activo || !['supervisor', 'gerencia'].includes(perfilSolicitante.rol)) return json({ error: 'No autorizada' }, 403)

    const { email, cliente, password } = await req.json()
    if (!email || !cliente || !password) return json({ error: 'Faltan datos: email, cliente o password' }, 400)

    const { data: nuevoUsuario, error: errorCreacion } = await clienteAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })
    if (errorCreacion || !nuevoUsuario.user) return json({ error: errorCreacion?.message ?? 'Error creando el usuario' }, 400)

    const { error: errorAcceso } = await clienteAdmin.from('cliente_accesos').insert({
      usuario_id: nuevoUsuario.user.id,
      cliente: String(cliente).trim(),
      // El acceso de cliente pertenece a la empresa de quien lo crea (service role no tiene auth.uid())
      empresa_id: perfilSolicitante.empresa_id,
    })
    if (errorAcceso) {
      // Igual que crear-empleada: sin fila de acceso no queda una cuenta huerfana
      await clienteAdmin.auth.admin.deleteUser(nuevoUsuario.user.id)
      return json({ error: errorAcceso.message }, 400)
    }

    return json({ ok: true, id: nuevoUsuario.user.id })
  } catch (err) {
    return json({ error: String(err) }, 500)
  }
})
