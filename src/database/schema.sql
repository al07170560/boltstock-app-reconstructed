-- ============================================================================
-- BoltStock Industrial - Esquema de Base de Datos Relacional (SQLite / SQL)
-- Proyecto: recovered-apk (9 tablas de dominio + app_state)
-- ============================================================================

PRAGMA foreign_keys = ON;

-- 1. Empresa única configurada
CREATE TABLE IF NOT EXISTS empresa (
  id TEXT PRIMARY KEY,
  nombre TEXT NOT NULL,
  sector TEXT NOT NULL,
  actualizado_en TEXT DEFAULT (datetime('now'))
);

-- 2. Plantas de la empresa (máximo 3 plantas por empresa)
CREATE TABLE IF NOT EXISTS plantas (
  id TEXT PRIMARY KEY,
  empresa_id TEXT NOT NULL,
  nombre TEXT NOT NULL,
  codigo TEXT NOT NULL UNIQUE,
  terminal TEXT NOT NULL UNIQUE,
  activa INTEGER NOT NULL DEFAULT 1,
  FOREIGN KEY (empresa_id) REFERENCES empresa(id) ON DELETE CASCADE
);

-- 3. Usuarios y roles del equipo (owner, manager, worker)
CREATE TABLE IF NOT EXISTS usuarios (
  id TEXT PRIMARY KEY,
  planta_id TEXT,
  rol TEXT NOT NULL CHECK (rol IN ('owner', 'manager', 'worker')),
  nombre TEXT NOT NULL,
  usuario TEXT NOT NULL UNIQUE,
  credencial_hash TEXT NOT NULL,
  creado_en TEXT DEFAULT (datetime('now')),
  FOREIGN KEY (planta_id) REFERENCES plantas(id) ON DELETE SET NULL
);

-- 4. Máquinas registradas en planta
CREATE TABLE IF NOT EXISTS maquinas (
  id TEXT PRIMARY KEY,
  planta_id TEXT NOT NULL,
  tag TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  detalles TEXT,
  costo_hora_detenida REAL CHECK (costo_hora_detenida IS NULL OR costo_hora_detenida >= 0),
  FOREIGN KEY (planta_id) REFERENCES plantas(id) ON DELETE CASCADE
);

-- 5. Piezas / Refacciones por máquina
CREATE TABLE IF NOT EXISTS piezas (
  id TEXT PRIMARY KEY,
  maquina_id TEXT NOT NULL,
  sku TEXT NOT NULL UNIQUE,
  nombre TEXT NOT NULL,
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  stock_minimo INTEGER NOT NULL DEFAULT 0 CHECK (stock_minimo >= 0),
  unidad TEXT NOT NULL DEFAULT 'Piezas',
  tamano TEXT CHECK (tamano IN ('pequena', 'mediana', 'grande')),
  costo_unitario REAL CHECK (costo_unitario IS NULL OR costo_unitario >= 0),
  FOREIGN KEY (maquina_id) REFERENCES maquinas(id) ON DELETE CASCADE
);

-- 6. Registro de mermas (3 categorías)
CREATE TABLE IF NOT EXISTS mermas (
  id TEXT PRIMARY KEY,
  pieza_id TEXT NOT NULL,
  categoria TEXT NOT NULL CHECK (categoria IN ('rotas', 'fueraDeMedida', 'incompletas')),
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  causa TEXT NOT NULL,
  fecha TEXT NOT NULL,
  registrado_por TEXT NOT NULL,
  FOREIGN KEY (pieza_id) REFERENCES piezas(id) ON DELETE CASCADE
);

-- 7. Registro de mantenimientos y paros de máquina
CREATE TABLE IF NOT EXISTS mantenimientos (
  id TEXT PRIMARY KEY,
  maquina_id TEXT NOT NULL,
  pieza_id TEXT,
  cantidad_reemplazada INTEGER NOT NULL DEFAULT 0 CHECK (cantidad_reemplazada >= 0),
  horas_detenidas REAL NOT NULL DEFAULT 0 CHECK (horas_detenidas >= 0),
  piezas_perdidas INTEGER NOT NULL DEFAULT 0 CHECK (piezas_perdidas >= 0),
  causa TEXT NOT NULL,
  fecha TEXT NOT NULL,
  registrado_por TEXT NOT NULL,
  FOREIGN KEY (maquina_id) REFERENCES maquinas(id) ON DELETE CASCADE,
  FOREIGN KEY (pieza_id) REFERENCES piezas(id) ON DELETE SET NULL
);

-- 8. Pedidos / Órdenes de despacho
CREATE TABLE IF NOT EXISTS pedidos (
  id TEXT PRIMARY KEY,
  planta_id TEXT NOT NULL,
  codigo TEXT NOT NULL UNIQUE,
  proveedor TEXT NOT NULL,
  tamano TEXT CHECK (tamano IN ('pequena', 'mediana', 'grande')),
  estado TEXT NOT NULL CHECK (estado IN ('En proceso', 'Confirmado', 'Cancelado')),
  fecha_creacion TEXT NOT NULL,
  fecha_llegada TEXT NOT NULL,
  fecha_recepcion TEXT,
  fecha_cancelacion TEXT,
  FOREIGN KEY (planta_id) REFERENCES plantas(id) ON DELETE CASCADE
);

-- 9. Ítems incluidos en cada pedido
CREATE TABLE IF NOT EXISTS pedido_items (
  id TEXT PRIMARY KEY,
  pedido_id TEXT NOT NULL,
  pieza_id TEXT,
  sku TEXT NOT NULL,
  nombre TEXT NOT NULL,
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  FOREIGN KEY (pedido_id) REFERENCES pedidos(id) ON DELETE CASCADE,
  FOREIGN KEY (pieza_id) REFERENCES piezas(id) ON DELETE SET NULL
);

-- Estado JSON local para conservar la interfaz AsyncStorage durante la transición.
CREATE TABLE IF NOT EXISTS app_state (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_plantas_empresa ON plantas(empresa_id);
CREATE INDEX IF NOT EXISTS idx_maquinas_planta ON maquinas(planta_id);
CREATE INDEX IF NOT EXISTS idx_piezas_maquina ON piezas(maquina_id);
CREATE INDEX IF NOT EXISTS idx_mermas_pieza ON mermas(pieza_id);
CREATE INDEX IF NOT EXISTS idx_mantenimientos_maquina ON mantenimientos(maquina_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_planta ON pedidos(planta_id);
CREATE INDEX IF NOT EXISTS idx_pedido_items_pedido ON pedido_items(pedido_id);
