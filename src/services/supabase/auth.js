import { SUPABASE_ANON_KEY, SUPABASE_URL, supabase, supabaseConfigurado } from './client';

function traducirError(mensaje) {
  const texto = String(mensaje || '').toLowerCase();
  if (texto.includes('invalid login credentials')) return 'Correo o contraseña incorrectos.';
  if (texto.includes('email not confirmed')) return 'Confirma tu correo antes de entrar.';
  if (texto.includes('rate limit') || texto.includes('too many')) return 'Demasiados intentos. Espera un momento.';
  if (texto.includes('network') || texto.includes('fetch')) return 'No hay conexión con Supabase.';
  return mensaje || 'No se pudo completar la operación.';
}

async function llamarFuncion(nombre, cuerpo, token) {
  if (!supabaseConfigurado) throw new Error('Supabase no está configurado en esta instalación.');
  const cabeceras = {
    'Content-Type': 'application/json',
    apikey: SUPABASE_ANON_KEY,
  };
  if (token) cabeceras.Authorization = `Bearer ${token}`;
  const respuesta = await fetch(`${SUPABASE_URL}/functions/v1/${nombre}`, {
    method: 'POST',
    headers: cabeceras,
    body: JSON.stringify(cuerpo ?? {}),
  });
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok || datos.ok === false) {
    throw new Error(datos.mensaje || `La operación ${nombre} falló (${respuesta.status}).`);
  }
  return datos;
}

export async function registrarDueno({ email, password, nombre, usuario }) {
  await llamarFuncion('registro-dueno', { email, password, nombre, usuario });
  return iniciarSesionEmail(email, password);
}

export async function iniciarSesionEmail(email, password) {
  if (!supabaseConfigurado) throw new Error('Supabase no está configurado en esta instalación.');
  const { data, error } = await supabase.auth.signInWithPassword({
    email: String(email || '').trim().toLowerCase(),
    password,
  });
  if (error) throw new Error(traducirError(error.message));
  return data;
}

export async function iniciarSesionTrabajadorNube(usuario, pin) {
  const datos = await llamarFuncion('login-trabajador', { usuario, pin });
  const { data, error } = await supabase.auth.verifyOtp({
    type: 'magiclink',
    token_hash: datos.token_hash,
  });
  if (error) throw new Error('No se pudo abrir la sesión del trabajador.');
  return data;
}

export async function crearMiembroNube(datos) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error('La sesión expiró. Vuelve a iniciar sesión.');
  return llamarFuncion('crear-miembro', datos, session.access_token);
}

export async function hayPerfiles() {
  if (!supabaseConfigurado) return true;
  const { data, error } = await supabase.rpc('fn_hay_perfiles');
  if (error) throw new Error('No se pudo consultar el estado de las cuentas.');
  return Boolean(data);
}

export async function cargarPerfil() {
  const { data: { user }, error: errorUsuario } = await supabase.auth.getUser();
  if (errorUsuario || !user) return null;
  const { data, error } = await supabase
    .from('perfiles')
    .select('id, empresa_id, planta_id, rol, nombre, nombre_usuario, activo')
    .eq('id', user.id)
    .maybeSingle();
  if (error) throw new Error('No se pudo leer tu perfil en Supabase.');
  return data;
}

export async function sesionActual() {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export async function cerrarSesionNube() {
  if (!supabaseConfigurado) return;
  try {
    await supabase.auth.signOut();
  } catch {
    // Si no hay red, la sesión local se limpia igual.
  }
}
