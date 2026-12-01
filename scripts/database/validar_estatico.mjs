#!/usr/bin/env node
/**
 * BoltStock Industrial - Validación estática de la preparación de base de datos
 * ============================================================================
 * Estado: COMPLETADO Y VERIFICADO (solo análisis estático; no toca base de datos).
 *
 * Revisa coherencia entre migraciones, documentación y scripts:
 *   - Nombres y orden de migraciones.
 *   - Que cada tabla tenga RLS y al menos una política.
 *   - Que las políticas apunten a tablas existentes.
 *   - Que no se inserten usuarios directamente en auth.users.
 *   - Que no haya llaves o tokens con aspecto real.
 *   - Que seed.sql no cargue datos automáticamente.
 *
 * Uso:
 *   node scripts/database/validar_estatico.mjs
 *
 * Salida: código 0 si todo pasa; código 1 si hay errores.
 */

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const errors = [];
const warnings = [];
const ok = [];

const EXPECTED_TABLES = [
  'empresa',
  'plantas',
  'perfiles',
  'maquinas',
  'piezas',
  'costos_piezas',
  'costos_maquinas',
  'mermas',
  'mantenimientos',
  'pedidos',
  'pedido_items',
];

function read(path) {
  return readFileSync(join(root, path), 'utf8');
}

function walk(dir, files = []) {
  if (!existsSync(dir)) return files;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === '.temp') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else if (/\.(sql|md|mjs|js|toml|mmd|svg|example)$/.test(entry.name) || entry.name === '.env.example') {
      files.push(full);
    }
  }
  return files;
}

function check(condition, message) {
  if (condition) ok.push(message);
  else errors.push(message);
}

// ---------------------------------------------------------------------------
// 1. Migraciones
// ---------------------------------------------------------------------------
const migrationDir = join(root, 'supabase', 'migrations');
const migrations = existsSync(migrationDir)
  ? readdirSync(migrationDir).filter((name) => name.endsWith('.sql')).sort()
  : [];

check(migrations.length === 7, `Hay ${migrations.length} migraciones (se esperaban 7).`);

const timestamps = [];
for (const file of migrations) {
  const match = file.match(/^(\d{14})_(\d{2})_([a-z0-9_]+)\.sql$/);
  check(Boolean(match), `Nombre de migración válido: ${file}`);
  if (match) timestamps.push(Number(match[1]));
  check(
    read(join('supabase', 'migrations', file)).includes('PREPARADO PENDIENTE DE EJECUCIÓN'),
    `La migración ${file} declara su estado.`,
  );
}

check(
  new Set(timestamps).size === timestamps.length,
  'Los timestamps de migración son únicos.',
);
check(
  timestamps.every((value, index) => index === 0 || value > timestamps[index - 1]),
  'Los timestamps de migración están en orden ascendente.',
);

const migrationSql = migrations
  .map((file) => read(join('supabase', 'migrations', file)))
  .join('\n')
  .replace(/--[^\n]*/g, '');

// ---------------------------------------------------------------------------
// 2. Tablas, RLS y políticas
// ---------------------------------------------------------------------------
const policyChunks = migrationSql.split(/create policy/i).slice(1);
const policyTables = new Map();

for (const chunk of policyChunks) {
  const match = chunk.match(/on public\.([a-z_]+)\s+for/i);
  if (!match) continue;
  const table = match[1];
  policyTables.set(table, (policyTables.get(table) || 0) + 1);
}

for (const table of EXPECTED_TABLES) {
  check(
    new RegExp(`create table if not exists public\\.${table}\\b`, 'i').test(migrationSql),
    `Tabla creada: public.${table}`,
  );
  check(
    new RegExp(`alter table public\\.${table}\\s+enable row level security`, 'i').test(migrationSql),
    `RLS habilitado: public.${table}`,
  );
  check(
    (policyTables.get(table) || 0) > 0,
    `Política RLS presente: public.${table}`,
  );
}

for (const table of policyTables.keys()) {
  check(
    EXPECTED_TABLES.includes(table),
    `La política apunta a una tabla conocida: public.${table}`,
  );
}

check(
  !/create table[^;]*public\.app_state/i.test(migrationSql),
  'No se traslada la tabla SQLite app_state a PostgreSQL.',
);

// ---------------------------------------------------------------------------
// 3. Autenticación
// ---------------------------------------------------------------------------
check(
  /references auth\.users \(id\)/i.test(migrationSql),
  'perfiles referencia auth.users(id).',
);
check(
  !/insert\s+into\s+auth\.users/i.test(migrationSql),
  'Las migraciones no insertan directamente en auth.users.',
);

const scriptsDir = join(root, 'scripts', 'database');
const scriptFiles = existsSync(scriptsDir)
  ? readdirSync(scriptsDir).filter((name) => name.endsWith('.sql'))
  : [];
const scriptsSql = scriptFiles
  .map((file) => readFileSync(join(scriptsDir, file), 'utf8'))
  .join('\n');
check(
  !/insert\s+into\s+auth\.users/i.test(scriptsSql),
  'Los scripts administrativos no insertan directamente en auth.users.',
);
check(
  /auth\/v1\/admin\/users/.test(read('scripts/database/01_crear_usuarios_prueba.mjs')),
  'La creación de usuarios usa la Admin API oficial de Supabase Auth.',
);

// ---------------------------------------------------------------------------
// 4. Seed y configuración
// ---------------------------------------------------------------------------
const seed = read('supabase/seed.sql');
check(
  !/insert\s+into/i.test(seed.replace(/--[^\n]*/g, '')),
  'seed.sql no carga datos automáticamente.',
);
const config = read('supabase/config.toml');
check(
  /auto_expose_new_tables\s*=\s*false/.test(config),
  'config.toml exige GRANT explícito (auto_expose_new_tables = false).',
);
check(
  /\[db\.seed\][\s\S]*?enabled\s*=\s*false/.test(config),
  'config.toml no ejecuta seed.sql automáticamente.',
);

// ---------------------------------------------------------------------------
// 5. Documentación y scripts esperados
// ---------------------------------------------------------------------------
const docs = [
  '01_analisis.md',
  '02_modelo_entidad_relacion.md',
  '03_diccionario_datos.md',
  '04_integridad_referencial.md',
  '05_matriz_permisos.md',
  '06_plan_pruebas.md',
  '07_guia_despliegue.md',
  '08_informe_profesor.md',
];
for (const doc of docs) {
  check(existsSync(join(root, 'docs', 'database', doc)), `Documento presente: docs/database/${doc}`);
}

for (const test of ['01_esquema_test.sql', '02_integridad_test.sql', '03_rls_test.sql']) {
  check(existsSync(join(root, 'supabase', 'tests', test)), `Prueba presente: supabase/tests/${test}`);
}

check(existsSync(join(root, 'docs', 'database', 'diagrama_er.mmd')), 'Diagrama Mermaid presente.');
check(existsSync(join(root, 'docs', 'database', 'diagrama_er.svg')), 'Diagrama SVG presente.');
check(existsSync(join(root, '.env.example')), 'Existe .env.example sin secretos.');

// ---------------------------------------------------------------------------
// 6. Escaneo de secretos
// ---------------------------------------------------------------------------
const secretPatterns = [
  { name: 'JWT con aspecto real', regex: /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/ },
  { name: 'llave secreta Supabase', regex: /sb_secret_[A-Za-z0-9]{10,}/ },
  {
    name: 'asignación de service role key',
    regex: /service_role_key\s*[:=]\s*["'](?!(?:tu_|TU_|COLOCA|AQUI|AQUÍ|example|test|ficticia|una-|xxx|\.\.\.))[A-Za-z0-9._-]{10,}["']/i,
  },
];

const scanRoots = ['docs', 'supabase', 'scripts'].map((dir) => join(root, dir));
const scanFiles = [join(root, '.env.example'), ...scanRoots.flatMap((dir) => walk(dir))];
let secretHits = 0;
for (const file of scanFiles) {
  if (!existsSync(file)) continue;
  const content = readFileSync(file, 'utf8');
  for (const pattern of secretPatterns) {
    if (pattern.regex.test(content)) {
      errors.push(`Posible secreto (${pattern.name}) en ${relative(root, file)}`);
      secretHits += 1;
    }
  }
}
if (secretHits === 0) ok.push('Escaneo de secretos sin coincidencias reales.');

// ---------------------------------------------------------------------------
// 7. Coherencia básica del SQL
// ---------------------------------------------------------------------------
for (const file of migrations) {
  const sql = read(join('supabase', 'migrations', file)).replace(/--[^\n]*/g, '');
  const open = (sql.match(/\(/g) || []).length;
  const close = (sql.match(/\)/g) || []).length;
  check(open === close, `Paréntesis balanceados en ${file} (${open} abiertos, ${close} cerrados).`);
}

for (const file of ['01_esquema_test.sql', '02_integridad_test.sql', '03_rls_test.sql']) {
  const sql = read(join('supabase', 'tests', file));
  check(
    !/^\s*(drop|truncate)\s+(table|schema)/im.test(sql),
    `La prueba ${file} no destruye el esquema.`,
  );
}

// ---------------------------------------------------------------------------
// Resultado
// ---------------------------------------------------------------------------
console.log('\nValidación estática de la preparación de base de datos\n');
console.log(`Migraciones encontradas: ${migrations.length}`);
console.log(`Tablas con política RLS: ${policyTables.size} de ${EXPECTED_TABLES.length}`);
console.log(`Comprobaciones superadas: ${ok.length}`);

if (warnings.length) {
  console.log('\nAdvertencias:');
  for (const warning of warnings) console.log(`  - ${warning}`);
}

if (errors.length) {
  console.error('\nERRORES:');
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log('\nOK: la preparación estática es coherente.');
console.log('Esto NO prueba que las migraciones se apliquen ni que RLS funcione en ejecución.');
