import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STATE_KEYS, STORAGE_KEYS, LEGACY_KEYS } from '../database/keys';
import { buildRelationalProjection } from '../database/relationalProjection';
import { diffRows } from '../database/projectionDiff';

const DATABASE_NAME = 'boltstock-recovered-apk-v1.db';
const DATABASE_MIGRATION_KEY = '__boltstock_sqlite_migration_v1__';
const PEPPER_KEY = 'boltstock.credential-pepper.v1';

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS empresa (
  id TEXT PRIMARY KEY, nombre TEXT NOT NULL, sector TEXT NOT NULL,
  actualizado_en TEXT DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS plantas (
  id TEXT PRIMARY KEY, empresa_id TEXT NOT NULL, nombre TEXT NOT NULL,
  codigo TEXT NOT NULL UNIQUE, terminal TEXT NOT NULL UNIQUE,
  activa INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY (empresa_id) REFERENCES empresa(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS usuarios (
  id TEXT PRIMARY KEY, planta_id TEXT,
  rol TEXT NOT NULL CHECK (rol IN ('owner', 'manager', 'worker')),
  nombre TEXT NOT NULL, usuario TEXT NOT NULL UNIQUE,
  credencial_hash TEXT NOT NULL, creado_en TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (planta_id) REFERENCES plantas(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS maquinas (
  id TEXT PRIMARY KEY, planta_id TEXT NOT NULL, tag TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL, detalles TEXT,
  costo_hora_detenida REAL CHECK (costo_hora_detenida IS NULL OR costo_hora_detenida >= 0),
  FOREIGN KEY (planta_id) REFERENCES plantas(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS piezas (
  id TEXT PRIMARY KEY, maquina_id TEXT NOT NULL, sku TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL, stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  stock_minimo INTEGER NOT NULL DEFAULT 0 CHECK (stock_minimo >= 0),
  unidad TEXT NOT NULL DEFAULT 'Piezas',
  tamano TEXT CHECK (tamano IN ('pequena', 'mediana', 'grande')),
  costo_unitario REAL CHECK (costo_unitario IS NULL OR costo_unitario >= 0),
  FOREIGN KEY (maquina_id) REFERENCES maquinas(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS mermas (
  id TEXT PRIMARY KEY, pieza_id TEXT NOT NULL,
  categoria TEXT NOT NULL CHECK (categoria IN ('rotas', 'fueraDeMedida', 'incompletas')),
  cantidad INTEGER NOT NULL CHECK (cantidad > 0), causa TEXT NOT NULL, fecha TEXT NOT NULL,
  registrado_por TEXT NOT NULL,
  FOREIGN KEY (pieza_id) REFERENCES piezas(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS mantenimientos (
  id TEXT PRIMARY KEY, maquina_id TEXT NOT NULL, pieza_id TEXT,
  cantidad_reemplazada INTEGER NOT NULL DEFAULT 0 CHECK (cantidad_reemplazada >= 0),
  horas_detenidas REAL NOT NULL DEFAULT 0 CHECK (horas_detenidas >= 0),
  piezas_perdidas INTEGER NOT NULL DEFAULT 0 CHECK (piezas_perdidas >= 0),
  causa TEXT NOT NULL, fecha TEXT NOT NULL, registrado_por TEXT NOT NULL,
  FOREIGN KEY (maquina_id) REFERENCES maquinas(id) ON DELETE CASCADE,
  FOREIGN KEY (pieza_id) REFERENCES piezas(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS pedidos (
  id TEXT PRIMARY KEY, planta_id TEXT NOT NULL, codigo TEXT NOT NULL UNIQUE,
  proveedor TEXT NOT NULL, tamano TEXT CHECK (tamano IN ('pequena', 'mediana', 'grande')),
  estado TEXT NOT NULL CHECK (estado IN ('En proceso', 'Confirmado', 'Cancelado')),
  fecha_creacion TEXT NOT NULL, fecha_llegada TEXT NOT NULL,
  fecha_recepcion TEXT, fecha_cancelacion TEXT,
  FOREIGN KEY (planta_id) REFERENCES plantas(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS pedido_items (
  id TEXT PRIMARY KEY, pedido_id TEXT NOT NULL, pieza_id TEXT,
  sku TEXT NOT NULL, nombre TEXT NOT NULL, cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
  FOREIGN KEY (pieza_id) REFERENCES piezas(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS app_state (
  key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_plantas_empresa ON plantas(empresa_id);
CREATE INDEX IF NOT EXISTS idx_maquinas_planta ON maquinas(planta_id);
CREATE INDEX IF NOT EXISTS idx_piezas_maquina ON piezas(maquina_id);
CREATE INDEX IF NOT EXISTS idx_mermas_pieza ON mermas(pieza_id);
CREATE INDEX IF NOT EXISTS idx_mantenimientos_maquina ON mantenimientos(maquina_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_planta ON pedidos(planta_id);
CREATE INDEX IF NOT EXISTS idx_pedido_items_pedido ON pedido_items(pedido_id);
`;

let databasePromise;
let queue = Promise.resolve();
let storageErrorHandler = () => {};

function serialized(task) {
  const result = queue.then(task, task);
  queue = result.catch(() => {});
  return result;
}

function reportStorageError(error, operation) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[SQLite] ${operation} failed: ${message}`);
  storageErrorHandler(message, operation);
}

function openDatabase() {
  if (!databasePromise) {
    databasePromise = SQLite.openDatabaseAsync(DATABASE_NAME).then(async (db) => {
      await db.execAsync('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
      await db.execAsync(SCHEMA_SQL);
      const version = await db.getFirstAsync('PRAGMA user_version');
      if ((version?.user_version || 0) < 1) await db.execAsync('PRAGMA user_version = 1');
      return db;
    }).catch((error) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

function parseJson(value, key) {
  try {
    return JSON.parse(value);
  } catch (error) {
    throw new Error(`El dato guardado en ${key} no es JSON válido: ${error.message}`);
  }
}

async function readStateRows(db) {
  const rows = await db.getAllAsync('SELECT key, value FROM app_state');
  return Object.fromEntries(rows.map(({ key, value }) => [key, value]));
}

async function readAuthJson(db, key) {
  if (key === STORAGE_KEYS.ADMIN) {
    const owner = await db.getFirstAsync(
      "SELECT id, rol, nombre, usuario, credencial_hash FROM usuarios WHERE rol = 'owner' LIMIT 1"
    );
    return owner ? JSON.stringify({
      id: owner.id,
      rol: owner.rol,
      nombre: owner.nombre,
      usuario: owner.usuario,
      credentialHash: owner.credencial_hash,
    }) : null;
  }
  const users = await db.getAllAsync(
    "SELECT id, rol, nombre, usuario, credencial_hash FROM usuarios WHERE rol != 'owner' ORDER BY creado_en, id"
  );
  return JSON.stringify(users.map((user) => ({
    id: user.id,
    rol: user.rol,
    nombre: user.nombre,
    usuario: user.usuario,
    credentialHash: user.credencial_hash,
  })));
}

async function getPepper() {
  let pepper = await SecureStore.getItemAsync(PEPPER_KEY);
  if (pepper) return pepper;
  const randomBytes = await Crypto.getRandomBytesAsync(32);
  pepper = Array.from(randomBytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  await SecureStore.setItemAsync(PEPPER_KEY, pepper);
  return pepper;
}

async function createCredentialHash(secret) {
  if (typeof secret !== 'string' || !secret) throw new Error('La credencial no puede estar vacía.');
  const pepper = await getPepper();
  const saltBytes = await Crypto.getRandomBytesAsync(16);
  const salt = Array.from(saltBytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  const digest = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${pepper}:${salt}:${secret}`
  );
  return `v1$${salt}$${digest}`;
}

async function matchesCredential(hash, secret) {
  if (typeof hash !== 'string' || typeof secret !== 'string' || !secret) return false;
  const [version, salt, expected] = hash.split('$');
  if (version !== 'v1' || !salt || !expected) return false;
  const pepper = await getPepper();
  const actual = await Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${pepper}:${salt}:${secret}`
  );
  return actual === expected;
}

async function saveOwner(db, value) {
  const owner = parseJson(value, STORAGE_KEYS.ADMIN);
  const username = typeof owner?.usuario === 'string' ? owner.usuario.trim() : '';
  const name = typeof owner?.nombre === 'string' ? owner.nombre.trim() : '';
  const hash = owner?.clave ? await createCredentialHash(owner.clave) : owner?.credentialHash;
  if (!username || !name || typeof hash !== 'string') {
    throw new Error('Los datos de la cuenta del dueño están incompletos.');
  }
  await db.runAsync("DELETE FROM usuarios WHERE rol = 'owner'");
  await db.runAsync(
    `INSERT INTO usuarios (id, planta_id, rol, nombre, usuario, credencial_hash)
     VALUES (?, NULL, 'owner', ?, ?, ?)`,
    owner.id || 'owner',
    name,
    username,
    hash
  );
}

async function saveTeam(db, value) {
  const team = parseJson(value, STORAGE_KEYS.EQUIPO);
  if (!Array.isArray(team)) throw new Error('La lista de equipo debe ser un arreglo.');
  const owner = await db.getFirstAsync("SELECT usuario FROM usuarios WHERE rol = 'owner' LIMIT 1");
  const rows = [];
  for (const member of team) {
    const username = typeof member?.usuario === 'string' ? member.usuario.trim() : '';
    const name = typeof member?.nombre === 'string' ? member.nombre.trim() : '';
    const hash = member?.credentialHash || await createCredentialHash(
      member?.rol === 'worker' ? member?.pin : member?.clave
    );
    if (!member?.id || !username || !name || !['worker', 'manager'].includes(member.rol) || !hash) {
      throw new Error('Una cuenta del equipo tiene datos incompletos.');
    }
    if (owner?.usuario?.trim().toLocaleLowerCase() === username.toLocaleLowerCase()) {
      throw new Error('El usuario del equipo coincide con el usuario del dueño.');
    }
    rows.push({ id: member.id, rol: member.rol, nombre: name, usuario: username, hash });
  }
  await db.runAsync("DELETE FROM usuarios WHERE rol != 'owner'");
  for (const member of rows) {
    await db.runAsync(
      `INSERT INTO usuarios (id, planta_id, rol, nombre, usuario, credencial_hash)
       VALUES (?, NULL, ?, ?, ?, ?)`,
      member.id,
      member.rol,
      member.nombre,
      member.usuario,
      member.hash
    );
  }
}

// Tablas de dominio en orden padre -> hijo, con sus columnas en el mismo
// orden usado por los INSERT/UPDATE parametrizados. `filas` extrae del
// proyecto la lista de objetos a sincronizar con esa tabla.
const TABLAS_RELACIONALES = [
  { tabla: 'empresa', columnas: ['id', 'nombre', 'sector'], filas: (p) => [p.company] },
  {
    tabla: 'plantas',
    columnas: ['id', 'empresa_id', 'nombre', 'codigo', 'terminal', 'activa'],
    filas: (p) => p.plants,
  },
  {
    tabla: 'maquinas',
    columnas: ['id', 'planta_id', 'tag', 'nombre', 'detalles', 'costo_hora_detenida'],
    filas: (p) => p.machines,
  },
  {
    tabla: 'piezas',
    columnas: ['id', 'maquina_id', 'sku', 'nombre', 'stock', 'stock_minimo', 'unidad', 'tamano', 'costo_unitario'],
    filas: (p) => p.parts,
  },
  {
    tabla: 'mermas',
    columnas: ['id', 'pieza_id', 'categoria', 'cantidad', 'causa', 'fecha', 'registrado_por'],
    filas: (p) => p.mermas,
  },
  {
    tabla: 'mantenimientos',
    columnas: [
      'id', 'maquina_id', 'pieza_id', 'cantidad_reemplazada', 'horas_detenidas',
      'piezas_perdidas', 'causa', 'fecha', 'registrado_por',
    ],
    filas: (p) => p.mantenimientos,
  },
  {
    tabla: 'pedidos',
    columnas: [
      'id', 'planta_id', 'codigo', 'proveedor', 'tamano', 'estado',
      'fecha_creacion', 'fecha_llegada', 'fecha_recepcion', 'fecha_cancelacion',
    ],
    filas: (p) => p.pedidos,
  },
  {
    tabla: 'pedido_items',
    columnas: ['id', 'pedido_id', 'pieza_id', 'sku', 'nombre', 'cantidad'],
    filas: (p) => p.pedidoItems,
  },
];

// Sustituye el patrón anterior (borrar las 8 tablas completas y reinsertar
// todo en cada escritura) por una sincronización puntual: por cada tabla se
// compara lo que ya hay contra lo que se necesita (diffRows, en
// projectionDiff.js, es una función pura y con pruebas propias) y solo se
// borra/inserta/actualiza lo que realmente cambió. Esto evita reescribir el
// historial completo de mermas, mantenimientos y pedidos en operaciones que
// solo tocan una pieza, y permite reintentos seguros: si nada cambió, la
// sincronización de esa tabla no ejecuta ningún SQL.
async function replaceRelationalProjection(db, state) {
  const projection = buildRelationalProjection(state);

  // Se borra en orden hijo -> padre para no depender de que CASCADE resuelva
  // el orden; se inserta/actualiza en orden padre -> hijo para respetar las
  // llaves foráneas en la propia transacción.
  for (const { tabla, columnas, filas } of [...TABLAS_RELACIONALES].reverse()) {
    const actuales = await db.getAllAsync(`SELECT * FROM ${tabla}`);
    const deseadas = filas(projection).filter(Boolean);
    const { aBorrar } = diffRows(actuales, deseadas, { columnas });
    for (const id of aBorrar) {
      await db.runAsync(`DELETE FROM ${tabla} WHERE id = ?`, id);
    }
  }

  for (const { tabla, columnas, filas } of TABLAS_RELACIONALES) {
    const actuales = await db.getAllAsync(`SELECT * FROM ${tabla}`);
    const deseadas = filas(projection).filter(Boolean);
    const { aInsertar, aActualizar } = diffRows(actuales, deseadas, { columnas });

    for (const fila of aInsertar) {
      const marcadores = columnas.map(() => '?').join(', ');
      await db.runAsync(
        `INSERT INTO ${tabla} (${columnas.join(', ')}) VALUES (${marcadores})`,
        ...columnas.map((columna) => fila[columna] ?? null)
      );
    }
    for (const fila of aActualizar) {
      const asignaciones = columnas.filter((c) => c !== 'id').map((c) => `${c} = ?`).join(', ');
      const valores = columnas.filter((c) => c !== 'id').map((columna) => fila[columna] ?? null);
      await db.runAsync(`UPDATE ${tabla} SET ${asignaciones} WHERE id = ?`, ...valores, fila.id);
    }
  }
}

function parseStateRows(rows) {
  const state = {};
  for (const key of STATE_KEYS) {
    if (rows[key] === undefined) throw new Error(`Falta importar el dato requerido ${key}.`);
    state[key] = parseJson(rows[key], key);
  }
  return state;
}

async function writeStateBatch(db, entries, { migrationMarker = null } = {}) {
  for (const [key, value] of Object.entries(entries)) {
    await db.runAsync(
      'INSERT INTO app_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      key,
      value
    );
  }
  const rows = await readStateRows(db);
  await replaceRelationalProjection(db, parseStateRows(rows));
  if (migrationMarker) {
    await db.runAsync(
      'INSERT INTO app_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      DATABASE_MIGRATION_KEY,
      migrationMarker
    );
  }
}

async function verifyImportedState(db, expectedEntries) {
  for (const [key, expected] of Object.entries(expectedEntries)) {
    const row = await db.getFirstAsync('SELECT value FROM app_state WHERE key = ?', key);
    if (!row || row.value !== expected) throw new Error(`La verificación de SQLite falló para ${key}.`);
  }
  const projection = buildRelationalProjection(parseStateRows(await readStateRows(db)));
  const counts = await Promise.all([
    db.getFirstAsync('SELECT COUNT(*) AS count FROM plantas'),
    db.getFirstAsync('SELECT COUNT(*) AS count FROM maquinas'),
    db.getFirstAsync('SELECT COUNT(*) AS count FROM piezas'),
    db.getFirstAsync('SELECT COUNT(*) AS count FROM mermas'),
    db.getFirstAsync('SELECT COUNT(*) AS count FROM mantenimientos'),
    db.getFirstAsync('SELECT COUNT(*) AS count FROM pedidos'),
    db.getFirstAsync('SELECT COUNT(*) AS count FROM pedido_items'),
  ]);
  const expectedCounts = [
    projection.plants.length,
    projection.machines.length,
    projection.parts.length,
    projection.mermas.length,
    projection.mantenimientos.length,
    projection.pedidos.length,
    projection.pedidoItems.length,
  ];
  if (counts.some((row, index) => row.count !== expectedCounts[index])) {
    throw new Error('La verificación de filas relacionales de SQLite no coincide con los datos importados.');
  }
  const foreignKeyErrors = await db.getAllAsync('PRAGMA foreign_key_check');
  if (foreignKeyErrors.length) throw new Error('La importación dejó referencias SQLite inválidas.');
}

async function verifyCurrentState(db) {
  const rows = await readStateRows(db);
  const entries = {};
  for (const key of STATE_KEYS) {
    if (typeof rows[key] !== 'string') throw new Error(`Falta el estado SQLite requerido ${key}.`);
    entries[key] = rows[key];
  }
  await verifyImportedState(db, entries);
}

async function clearLegacyStorage(legacyKeys) {
  await AsyncStorage.multiRemove(legacyKeys);
  const remaining = await AsyncStorage.multiGet(legacyKeys);
  const uncleared = remaining.filter(([, value]) => value !== null).map(([key]) => key);
  if (uncleared.length) throw new Error(`No se pudieron retirar las claves antiguas: ${uncleared.join(', ')}`);
}

export async function initializeDatabase({ defaults }) {
  return serialized(async () => {
    const db = await openDatabase();
    const keys = [...STATE_KEYS];
    const legacyEntries = await AsyncStorage.multiGet(LEGACY_KEYS);
    const storedEntries = Object.fromEntries(legacyEntries);
    const currentMarker = await db.getFirstAsync(
      'SELECT value FROM app_state WHERE key = ?',
      DATABASE_MIGRATION_KEY
    );

    if (currentMarker?.value !== '1') {
      const entries = {};
      for (const key of keys) {
        entries[key] = storedEntries[key] === null || storedEntries[key] === undefined
          ? defaults[key]
          : storedEntries[key];
        if (typeof entries[key] !== 'string') {
          throw new Error(`No se pudo preparar la migración del dato ${key}.`);
        }
      }
      const parsed = parseStateRows(entries);
      buildRelationalProjection(parsed);
      await db.withTransactionAsync(async () => {
        await writeStateBatch(db, entries, { migrationMarker: '1' });
        await verifyImportedState(db, entries);
      });
    } else {
      await verifyCurrentState(db);
    }

    await clearLegacyStorage(LEGACY_KEYS);
    return true;
  }).catch((error) => {
    reportStorageError(error, 'initialization/migration');
    throw error;
  });
}

export async function verifyCredential(credentialHash, secret) {
  try {
    return await matchesCredential(credentialHash, secret);
  } catch (error) {
    reportStorageError(error, 'credential verification');
    throw error;
  }
}

export function setStorageErrorHandler(handler) {
  storageErrorHandler = typeof handler === 'function' ? handler : () => {};
}

export const storage = {
  getItem: async (key) => {
    const result = await storage.getItemResult(key);
    if (!result.exito) throw new Error(`No se pudo leer ${key} desde SQLite.`);
    return result.valor;
  },

  getItemResult: async (key) => serialized(async () => {
    try {
      const db = await openDatabase();
      if (key === STORAGE_KEYS.ADMIN || key === STORAGE_KEYS.EQUIPO) {
        return { exito: true, valor: await readAuthJson(db, key) };
      }
      const row = await db.getFirstAsync('SELECT value FROM app_state WHERE key = ?', key);
      return { exito: true, valor: row?.value ?? null };
    } catch (error) {
      reportStorageError(error, `read ${key}`);
      return { exito: false, valor: null };
    }
  }),

  setItem: async (key, value) => serialized(async () => {
    try {
      const db = await openDatabase();
      if (key === STORAGE_KEYS.ADMIN || key === STORAGE_KEYS.EQUIPO) {
        await db.withTransactionAsync(async () => {
          if (key === STORAGE_KEYS.ADMIN) await saveOwner(db, value);
          else await saveTeam(db, value);
        });
        return true;
      }
      if (typeof value !== 'string') throw new Error('SQLite requiere guardar valores de texto.');
      await db.withTransactionAsync(async () => {
        await db.runAsync(
          'INSERT INTO app_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
          key,
          value
        );
        if (STATE_KEYS.includes(key)) {
          await replaceRelationalProjection(db, parseStateRows(await readStateRows(db)));
        }
      });
      return true;
    } catch (error) {
      reportStorageError(error, `write ${key}`);
      return false;
    }
  }),

  // Escribe varias claves de app_state y sincroniza la proyección relacional
  // una sola vez, dentro de una única transacción SQLite. Se usa cuando una
  // acción de negocio debe guardar más de una clave a la vez de forma
  // indivisible -por ejemplo, confirmar un pedido y sumar el stock recibido:
  // ambas cosas quedan guardadas juntas o ninguna de las dos queda guardada.
  setItems: async (entries) => serialized(async () => {
    const keys = Object.keys(entries || {});
    try {
      if (keys.some((key) => key === STORAGE_KEYS.ADMIN || key === STORAGE_KEYS.EQUIPO)) {
        throw new Error('setItems no admite credenciales; usa setItem para ADMIN/EQUIPO.');
      }
      if (keys.some((key) => typeof entries[key] !== 'string')) {
        throw new Error('SQLite requiere guardar valores de texto.');
      }
      const db = await openDatabase();
      await db.withTransactionAsync(async () => {
        for (const key of keys) {
          await db.runAsync(
            'INSERT INTO app_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
            key,
            entries[key]
          );
        }
        if (keys.some((key) => STATE_KEYS.includes(key))) {
          await replaceRelationalProjection(db, parseStateRows(await readStateRows(db)));
        }
      });
      return true;
    } catch (error) {
      reportStorageError(error, `write multiple keys (${keys.join(', ')})`);
      return false;
    }
  }),

  multiGet: async (keys) => {
    const values = [];
    for (const key of keys) {
      const result = await storage.getItemResult(key);
      if (!result.exito) throw new Error(`No se pudo leer ${key} desde SQLite.`);
      values.push([key, result.valor]);
    }
    return values;
  },

  multiRemove: async (keys) => serialized(async () => {
    try {
      const db = await openDatabase();
      await db.withTransactionAsync(async () => {
        for (const key of keys) {
          if (key === STORAGE_KEYS.ADMIN) await db.runAsync("DELETE FROM usuarios WHERE rol = 'owner'");
          else if (key === STORAGE_KEYS.EQUIPO) await db.runAsync("DELETE FROM usuarios WHERE rol != 'owner'");
          else await db.runAsync('DELETE FROM app_state WHERE key = ?', key);
        }
      });
      return true;
    } catch (error) {
      reportStorageError(error, 'remove values');
      return false;
    }
  }),

  resetOperationalData: async (defaults) => serialized(async () => {
    try {
      const db = await openDatabase();
      await db.withTransactionAsync(async () => {
        for (const key of STATE_KEYS) {
          await db.runAsync(
            'INSERT INTO app_state (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
            key,
            defaults[key]
          );
        }
        await db.runAsync('DELETE FROM usuarios');
        await replaceRelationalProjection(db, parseStateRows(await readStateRows(db)));
      });
      return true;
    } catch (error) {
      reportStorageError(error, 'factory reset');
      return false;
    }
  }),
};
