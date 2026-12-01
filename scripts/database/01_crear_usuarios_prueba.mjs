#!/usr/bin/env node
/**
 * BoltStock Industrial - Crear usuarios de prueba con Supabase Auth (Admin API)
 * ============================================================================
 * Estado: PREPARADO PENDIENTE DE EJECUCIÓN.
 *
 * Este script NO crea perfiles ni datos operativos. Solo usa el mecanismo
 * oficial de Supabase Auth (Admin API) para crear identidades.
 *
 * Requisitos:
 *   - Node.js 18+ (el proyecto usa Node 24).
 *   - Variables de entorno (nunca en el chat ni en el repositorio):
 *       SUPABASE_URL                 https://<ref>.supabase.co  (o http://127.0.0.1:54321)
 *       SUPABASE_SERVICE_ROLE_KEY    llave service_role (SECRETA)
 *       TEST_USER_PASSWORD           contraseña ficticia de mínimo 8 caracteres
 *
 * Ejemplo en PowerShell (los valores se escriben solo en tu terminal):
 *   $env:SUPABASE_URL="https://TU_REFERENCIA.supabase.co"
 *   $env:SUPABASE_SERVICE_ROLE_KEY="..."
 *   $env:TEST_USER_PASSWORD="..."
 *   node scripts/database/01_crear_usuarios_prueba.mjs
 *
 * ADVERTENCIA: la llave service_role omite RLS. No debe usarse en la app
 * móvil, ni en Git, ni en capturas de pantalla. Este script es administrativo.
 */

const rawUrl = (process.env.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').trim();
const password = process.env.TEST_USER_PASSWORD ?? '';

const USERS = [
  { email: 'dueno.demo@example.test', nombre: 'Dueña Demo' },
  { email: 'gerente.demo@example.test', nombre: 'Gerente Demo' },
  { email: 'trabajador.demo@example.test', nombre: 'Trabajador Demo' },
  { email: 'trabajador2.demo@example.test', nombre: 'Trabajador Dos Demo' },
];

function fail(message) {
  console.error(`ERROR: ${message}`);
  process.exit(1);
}

function decodeKeyRole(key) {
  if (key.startsWith('sb_secret_')) return 'service_role';
  if (key.startsWith('sb_publishable_')) return 'anon';
  const parts = key.split('.');
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
    return typeof payload.role === 'string' ? payload.role : null;
  } catch {
    return null;
  }
}

if (!rawUrl) fail('Falta SUPABASE_URL. No se solicitan credenciales por el chat.');
let parsedUrl;
try {
  parsedUrl = new URL(rawUrl);
} catch {
  fail('SUPABASE_URL no es una URL válida.');
}
if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
  fail('SUPABASE_URL debe usar http o https.');
}
if (parsedUrl.protocol === 'http:' && !['127.0.0.1', 'localhost'].includes(parsedUrl.hostname)) {
  fail('Usa HTTPS fuera de localhost.');
}
if (!serviceKey) fail('Falta SUPABASE_SERVICE_ROLE_KEY.');
if (decodeKeyRole(serviceKey) !== 'service_role') {
  fail('La llave no es service_role. No uses la llave anónima/publicable para administrar usuarios.');
}
if (password.length < 8) {
  fail('TEST_USER_PASSWORD debe tener al menos 8 caracteres (regla de auth en config.toml).');
}

const headers = {
  apikey: serviceKey,
  Authorization: `Bearer ${serviceKey}`,
  'Content-Type': 'application/json',
};

async function request(path, options = {}) {
  const response = await fetch(`${rawUrl}${path}`, {
    ...options,
    headers: { ...headers, ...(options.headers ?? {}) },
    signal: AbortSignal.timeout(20000),
  });
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = null;
  }
  return { response, body, text };
}

async function findUserByEmail(email) {
  for (let page = 1; page <= 20; page += 1) {
    const { response, body } = await request(`/auth/v1/admin/users?page=${page}&per_page=100`);
    if (!response.ok) return null;
    const users = Array.isArray(body?.users) ? body.users : [];
    const found = users.find((user) => String(user.email ?? '').toLowerCase() === email.toLowerCase());
    if (found) return found;
    if (users.length < 100) return null;
  }
  return null;
}

console.log('Creando identidades de prueba con Supabase Auth Admin API...');
console.log(`Proyecto: ${parsedUrl.origin}`);
console.log('No se imprimen contraseñas ni llaves.\n');

for (const user of USERS) {
  const { response, body, text } = await request('/auth/v1/admin/users', {
    method: 'POST',
    body: JSON.stringify({
      email: user.email,
      password,
      email_confirm: true,
      user_metadata: { nombre: user.nombre },
    }),
  });

  if (response.ok) {
    console.log(`CREADO   ${user.email}  id=${body?.id ?? '(sin id en respuesta)'}`);
    continue;
  }

  if (response.status === 422 || /already|registered|exist/i.test(text)) {
    const existing = await findUserByEmail(user.email);
    console.log(
      `EXISTE   ${user.email}  id=${existing?.id ?? '(consulta el panel de Auth)'}`,
    );
    continue;
  }

  fail(
    `No se pudo crear ${user.email}. HTTP ${response.status}: `
    + `${body?.msg ?? body?.message ?? 'respuesta sin detalle'}`,
  );
}

console.log('\nSiguiente paso (manual, como administrador de la base):');
console.log('  Ejecutar scripts/database/02_perfiles_y_datos_prueba.sql');
console.log('  en el editor SQL del proyecto de PRUEBAS, no en producción.');
