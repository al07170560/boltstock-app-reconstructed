const STORAGE_KEYS = {
  EMPRESA: '@boltstock_empresa_v1',
  EMPRESA_INFO: '@boltstock_empresa_info_v1',
  PLANTAS: '@boltstock_plantas_v1',
  MAQUINAS: '@boltstock_maquinas_v1',
  MERMAS: '@boltstock_mermas_v1',
  PEDIDOS: '@boltstock_pedidos_v1',
  ADMIN: '@boltstock_admin_creds',
  EQUIPO: '@boltstock_equipo_v1',
  AUTH_MIGRATION: '@boltstock_auth_migration_version',
  MANTENIMIENTOS: '@boltstock_mantenimientos_v1',
  COSTOS_PIEZAS: '@boltstock_costos_piezas_v1',
  COSTOS_MAQUINAS: '@boltstock_costos_maquinas_v1',
};

const STATE_KEYS = [
  STORAGE_KEYS.EMPRESA,
  STORAGE_KEYS.EMPRESA_INFO,
  STORAGE_KEYS.PLANTAS,
  STORAGE_KEYS.MAQUINAS,
  STORAGE_KEYS.MERMAS,
  STORAGE_KEYS.PEDIDOS,
  STORAGE_KEYS.MANTENIMIENTOS,
  STORAGE_KEYS.COSTOS_PIEZAS,
  STORAGE_KEYS.COSTOS_MAQUINAS,
];

const LEGACY_KEYS = [...STATE_KEYS, STORAGE_KEYS.ADMIN, STORAGE_KEYS.EQUIPO, STORAGE_KEYS.AUTH_MIGRATION];

module.exports = { STORAGE_KEYS, STATE_KEYS, LEGACY_KEYS };
