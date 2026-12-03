import { supabase } from './client';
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
