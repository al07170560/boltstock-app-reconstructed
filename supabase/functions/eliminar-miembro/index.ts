// Elimina una cuenta del equipo. Solo dueño o gerente pueden hacerlo.
// Borra el perfil y el usuario de Auth para que no quede acceso huérfano.
import { clienteAdmin } from '../_shared/admin.ts';
import { fallo, json, leerJson, opciones } from '../_shared/http.ts';

type Entrada = { perfilId?: string };

function tokenDe(req: Request): string | null {
  const cabecera = req.headers.get('Authorization') ?? '';
  const [tipo, token] = cabecera.split(' ');
  return tipo?.toLowerCase() === 'bearer' && token ? token : null;
}

Deno.serve(async (req) => {
  const preflight = opciones(req);
  if (preflight) return preflight;
  if (req.method !== 'POST') return fallo('Método no permitido.', 405);

  const token = tokenDe(req);
  if (!token) return fallo('Se requiere una sesión activa.', 401);

  const admin = clienteAdmin();
  const { data: auth, error: errorAuth } = await admin.auth.getUser(token);
  if (errorAuth || !auth?.user) return fallo('La sesión expiró. Vuelve a iniciar sesión.', 401);

  const { data: actor } = await admin
    .from('perfiles')
    .select('id, empresa_id, rol, activo')
    .eq('id', auth.user.id)
    .maybeSingle();

  if (!actor || !actor.activo || !['owner', 'manager'].includes(actor.rol)) {
    return fallo('No tienes permiso para administrar al equipo.', 403);
  }

  const datos = await leerJson<Entrada>(req);
  if (!datos?.perfilId) return fallo('Falta el perfil a eliminar.');
  if (datos.perfilId === actor.id) {
    return fallo('No puedes eliminar tu propia cuenta desde aquí.', 400);
  }

  const { data: objetivo } = await admin
    .from('perfiles')
    .select('id, empresa_id, rol')
    .eq('id', datos.perfilId)
    .maybeSingle();

  if (!objetivo || objetivo.empresa_id !== actor.empresa_id) {
    return fallo('La cuenta no pertenece a tu empresa.', 404);
  }
  if (objetivo.rol === 'owner') {
    return fallo('No se puede eliminar a la cuenta dueña.', 403);
  }
  if (actor.rol === 'manager' && objetivo.rol !== 'worker') {
    return fallo('Un gerente solo puede eliminar trabajadores.', 403);
  }

  const { error: errorPerfil } = await admin.from('perfiles').delete().eq('id', objetivo.id);
  if (errorPerfil) return fallo('No se pudo eliminar el perfil.', 500);

  const { error: errorUsuario } = await admin.auth.admin.deleteUser(objetivo.id);
  if (errorUsuario) {
    // El perfil ya no existe; el usuario de Auth queda inactivo sin acceso
    // porque las políticas exigen un perfil activo.
    return json({ ok: true, advertencia: 'El acceso quedó bloqueado; limpia el usuario en Auth si es necesario.' });
  }

  return json({ ok: true });
});
