// Crea la cuenta inicial (dueño) desde el APK.
// Solo funciona mientras no exista ningún perfil: después, el alta pasa por
// un administrador autenticado (crear-miembro).
import {
  clienteAdmin, emailValido, normalizarUsuario, PATRON_USUARIO,
} from '../_shared/admin.ts';
import { fallo, json, leerJson, opciones } from '../_shared/http.ts';

type Entrada = {
  email?: string;
  password?: string;
  nombre?: string;
  usuario?: string;
};

Deno.serve(async (req) => {
  const preflight = opciones(req);
  if (preflight) return preflight;
  if (req.method !== 'POST') return fallo('Método no permitido.', 405);

  const datos = await leerJson<Entrada>(req);
  if (!datos) return fallo('Cuerpo JSON inválido.');

  const email = (datos.email ?? '').trim().toLowerCase();
  const password = datos.password ?? '';
  const nombre = (datos.nombre ?? '').trim();
  const usuario = normalizarUsuario(datos.usuario);

  if (!emailValido(email)) return fallo('Ingresa un correo electrónico válido.');
  if (password.length < 8) return fallo('La contraseña debe tener al menos 8 caracteres.');
  if (nombre.length < 2) return fallo('Ingresa el nombre del dueño.');
  if (!PATRON_USUARIO.test(usuario)) {
    return fallo('El usuario debe tener entre 3 y 40 caracteres: minúsculas, números, punto, guion o guion bajo.');
  }

  const admin = clienteAdmin();

  const { count, error: errorConteo } = await admin
    .from('perfiles')
    .select('id', { count: 'exact', head: true });
  if (errorConteo) return fallo('No se pudo verificar el estado de las cuentas.', 500);
  if ((count ?? 0) > 0) {
    return fallo('Ya existe una cuenta inicial. Pide a un administrador que te agregue al equipo.', 409);
  }

  const { data: empresa, error: errorEmpresa } = await admin
    .from('empresa')
    .select('id')
    .order('creado_en')
    .limit(1)
    .maybeSingle();
  if (errorEmpresa || !empresa) return fallo('Falta la empresa base en Supabase.', 500);

  const { data: planta, error: errorPlanta } = await admin
    .from('plantas')
    .select('id')
    .eq('empresa_id', empresa.id)
    .order('codigo')
    .limit(1)
    .maybeSingle();
  if (errorPlanta || !planta) return fallo('Falta la planta base en Supabase.', 500);

  const { data: creado, error: errorAuth } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (errorAuth || !creado?.user) {
    const yaExiste = (errorAuth?.message ?? '').toLowerCase().includes('already');
    return fallo(
      yaExiste ? 'Ese correo ya tiene una cuenta.' : 'No se pudo crear la cuenta de acceso.',
      409,
    );
  }

  const { data: perfil, error: errorPerfil } = await admin
    .from('perfiles')
    .insert({
      id: creado.user.id,
      empresa_id: empresa.id,
      planta_id: planta.id,
      rol: 'owner',
      nombre,
      nombre_usuario: usuario,
      activo: true,
    })
    .select()
    .single();

  if (errorPerfil) {
    await admin.auth.admin.deleteUser(creado.user.id);
    const duplicado = errorPerfil.code === '23505';
    return fallo(
      duplicado ? 'Ese nombre de usuario ya está en uso.' : 'No se pudo crear el perfil del dueño.',
      duplicado ? 409 : 500,
    );
  }

  return json({ ok: true, perfil });
});
