// Crea una cuenta de gerente o trabajador desde el APK.
// Requiere la sesión de un dueño o gerente activo. El correo/contraseña de
// gerentes los define quien crea la cuenta; los trabajadores usan PIN y un
// correo sintético que nunca recibe mensajes.
import {
  clienteAdmin, emailTrabajador, emailValido, normalizarUsuario, PATRON_USUARIO,
} from '../_shared/admin.ts';
import { fallo, json, leerJson, opciones } from '../_shared/http.ts';
import { hashPin, pinValido } from '../_shared/pin.ts';

type Entrada = {
  nombre?: string;
  usuario?: string;
  rol?: string;
  email?: string;
  password?: string;
  pin?: string;
  plantaId?: string;
};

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
    .select('id, empresa_id, planta_id, rol, activo')
    .eq('id', auth.user.id)
    .maybeSingle();

  if (!actor || !actor.activo || !['owner', 'manager'].includes(actor.rol)) {
    return fallo('No tienes permiso para administrar al equipo.', 403);
  }

  const datos = await leerJson<Entrada>(req);
  if (!datos) return fallo('Cuerpo JSON inválido.');

  const nombre = (datos.nombre ?? '').trim();
  const usuario = normalizarUsuario(datos.usuario);
  const rol = datos.rol === 'manager' ? 'manager' : datos.rol === 'worker' ? 'worker' : '';

  if (!rol) return fallo('El rol debe ser gerente o trabajador.');
  if (actor.rol === 'manager' && rol !== 'worker') {
    return fallo('Un gerente solo puede crear cuentas de trabajador.', 403);
  }
  if (nombre.length < 2) return fallo('Ingresa el nombre completo.');
  if (!PATRON_USUARIO.test(usuario)) {
    return fallo('El usuario debe tener entre 3 y 40 caracteres: minúsculas, números, punto, guion o guion bajo.');
  }

  const { data: ocupado } = await admin
    .from('perfiles')
    .select('id')
    .eq('nombre_usuario', usuario)
    .maybeSingle();
  if (ocupado) return fallo('Ese usuario ya está en uso.', 409);

  let plantaId: string | null = datos.plantaId ?? actor.planta_id ?? null;
  if (plantaId) {
    const { data: planta } = await admin
      .from('plantas')
      .select('id')
      .eq('id', plantaId)
      .eq('empresa_id', actor.empresa_id)
      .maybeSingle();
    if (!planta) return fallo('La planta indicada no pertenece a la empresa.', 400);
    plantaId = planta.id;
  }

  let email = '';
  let password = '';
  let pinParaGuardar: string | null = null;

  if (rol === 'manager') {
    email = (datos.email ?? '').trim().toLowerCase();
    password = datos.password ?? '';
    if (!emailValido(email)) return fallo('Ingresa un correo válido para el gerente.');
    if (password.length < 8) return fallo('La contraseña del gerente debe tener al menos 8 caracteres.');
  } else {
    if (!pinValido(datos.pin)) return fallo('El PIN debe tener entre 4 y 8 dígitos.');
    email = emailTrabajador(usuario);
    password = `${crypto.randomUUID()}Aa1!`;
    pinParaGuardar = datos.pin;
  }

  const { data: creado, error: errorCrear } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (errorCrear || !creado?.user) {
    const yaExiste = (errorCrear?.message ?? '').toLowerCase().includes('already');
    return fallo(yaExiste ? 'Ese correo ya tiene una cuenta.' : 'No se pudo crear la cuenta de acceso.', 409);
  }

  const { data: perfil, error: errorPerfil } = await admin
    .from('perfiles')
    .insert({
      id: creado.user.id,
      empresa_id: actor.empresa_id,
      planta_id: plantaId,
      rol,
      nombre,
      nombre_usuario: usuario,
      activo: true,
    })
    .select()
    .single();

  if (errorPerfil) {
    await admin.auth.admin.deleteUser(creado.user.id);
    return fallo('No se pudo crear el perfil del miembro.', 500);
  }

  if (rol === 'worker' && pinParaGuardar) {
    const { error: errorPin } = await admin
      .from('credenciales_trabajador')
      .insert({ perfil_id: perfil.id, pin_hash: await hashPin(pinParaGuardar) });
    if (errorPin) {
      await admin.from('perfiles').delete().eq('id', perfil.id);
      await admin.auth.admin.deleteUser(creado.user.id);
      return fallo('No se pudo guardar el PIN del trabajador.', 500);
    }
  }

  return json({
    ok: true,
    perfil: {
      id: perfil.id,
      nombre: perfil.nombre,
      usuario: perfil.nombre_usuario,
      rol: perfil.rol,
      plantaId: perfil.planta_id,
    },
  });
});
