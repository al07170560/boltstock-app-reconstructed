import { supabase, supabaseConfigurado } from './client';
import { crearMiembroNube } from './auth';

export async function cargarEquipoNube() {
  const { data, error } = await supabase
    .from('perfiles')
    .select('id, rol, nombre, nombre_usuario, planta_id, activo')
    .order('nombre');
  if (error) throw new Error('No se pudo leer el equipo desde Supabase.');
  return (data ?? []).map((perfil) => ({
    id: perfil.id,
    rol: perfil.rol,
    nombre: perfil.nombre,
    usuario: perfil.nombre_usuario,
    plantaId: perfil.planta_id,
    activo: perfil.activo,
  }));
}

export async function crearMiembroEquipo({ nombre, rol, usuario, clave, pin, email }) {
  return crearMiembroNube({
    nombre,
    rol,
    usuario,
    email,
    password: clave,
    pin,
  });
}

export async function eliminarMiembroNube(perfilId) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error('La sesión expiró. Vuelve a iniciar sesión.');

  const respuesta = await fetch(`${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/eliminar-miembro`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({ perfilId }),
  });
  const resultado = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok || resultado.ok === false) {
    throw new Error(resultado.mensaje || 'No se pudo eliminar la cuenta.');
  }
  return resultado;
}

// Elimina la cuenta dueña y todas las del equipo mediante una función de la
// base. El inventario y el historial se conservan; la app vuelve al alta
// inicial para registrar un dueño nuevo desde el APK.
export async function reiniciarAccesosNube() {
  if (!supabaseConfigurado) {
    throw new Error('Supabase no está configurado en esta instalación.');
  }

  const { data, error } = await supabase.rpc('fn_reiniciar_accesos');
  if (error) {
    const texto = String(error.message || '');
    if (texto.includes('Solo la cuenta dueña')) {
      throw new Error('Solo la cuenta dueña puede reiniciar los accesos.');
    }
    if (texto.includes('Se requiere una sesión')) {
      throw new Error('La sesión expiró. Vuelve a iniciar sesión.');
    }
    throw new Error('No se pudieron reiniciar los accesos. Inténtalo de nuevo.');
  }

  return { eliminados: typeof data === 'number' ? data : 0 };
}
