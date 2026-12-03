// Inicia sesión de un trabajador con usuario + PIN.
// Verifica el PIN contra el hash privado y, si es correcto, devuelve un token
// de un solo uso para que el APK obtenga una sesión real de Supabase.
import { clienteAdmin, normalizarUsuario, PATRON_USUARIO } from '../_shared/admin.ts';
import { fallo, json, leerJson, opciones } from '../_shared/http.ts';
import { pinValido, verificarPin } from '../_shared/pin.ts';

type Entrada = { usuario?: string; pin?: string };

const MAX_INTENTOS = 5;
const BLOQUEO_MS = 5 * 60 * 1000;

Deno.serve(async (req) => {
  const preflight = opciones(req);
  if (preflight) return preflight;
  if (req.method !== 'POST') return fallo('Método no permitido.', 405);

  const datos = await leerJson<Entrada>(req);
  if (!datos) return fallo('Cuerpo JSON inválido.');

  const usuario = normalizarUsuario(datos.usuario);
  if (!PATRON_USUARIO.test(usuario) || !pinValido(datos.pin)) {
    return fallo('Usuario o PIN incorrecto.', 401);
  }

  const admin = clienteAdmin();

  const { data: perfil } = await admin
    .from('perfiles')
    .select('id, nombre, rol, activo')
    .eq('nombre_usuario', usuario)
    .maybeSingle();

  if (!perfil || !perfil.activo || perfil.rol !== 'worker') {
    return fallo('Usuario o PIN incorrecto.', 401);
  }

  const { data: credencial } = await admin
    .from('credenciales_trabajador')
    .select('perfil_id, pin_hash, intentos_fallidos, bloqueado_hasta')
    .eq('perfil_id', perfil.id)
    .maybeSingle();

  if (!credencial) return fallo('Usuario o PIN incorrecto.', 401);

  if (credencial.bloqueado_hasta) {
    const restante = new Date(credencial.bloqueado_hasta).getTime() - Date.now();
    if (restante > 0) {
      const segundos = Math.ceil(restante / 1000);
      return fallo(`Demasiados intentos fallidos. Espera ${segundos} s.`, 423, {
        bloqueadoSegundos: segundos,
      });
    }
  }

  const correcto = await verificarPin(datos.pin, credencial.pin_hash);
  if (!correcto) {
    const intentos = (credencial.intentos_fallidos ?? 0) + 1;
    const bloquear = intentos >= MAX_INTENTOS;
    await admin
      .from('credenciales_trabajador')
      .update({
        intentos_fallidos: bloquear ? 0 : intentos,
        bloqueado_hasta: bloquear ? new Date(Date.now() + BLOQUEO_MS).toISOString() : null,
      })
      .eq('perfil_id', perfil.id);
    return fallo('Usuario o PIN incorrecto.', 401);
  }

  await admin
    .from('credenciales_trabajador')
    .update({ intentos_fallidos: 0, bloqueado_hasta: null })
    .eq('perfil_id', perfil.id);

  const { data: authUser } = await admin.auth.admin.getUserById(perfil.id);
  const email = authUser?.user?.email;
  if (!email) return fallo('La cuenta del trabajador no tiene correo asociado.', 500);

  const { data: enlace, error: errorEnlace } = await admin.auth.admin.generateLink({
    type: 'magiclink',
    email,
  });
  const tokenHash = enlace?.properties?.hashed_token;
  if (errorEnlace || !tokenHash) return fallo('No se pudo iniciar la sesión.', 500);

  return json({
    ok: true,
    token_hash: tokenHash,
    perfil: { id: perfil.id, nombre: perfil.nombre, rol: perfil.rol },
  });
});
