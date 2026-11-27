const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizarEstadoPedido,
  puedeAdministrarEquipo,
  puedeCrearGerentes,
  puedeVerCostos,
  PROVEEDORES_POR_TAMANO,
  esClaveValida,
  esPinTrabajadorValido,
  crearCuentaEquipo,
  autenticarTrabajador,
  migrarCuentaTrabajadorAntigua,
  resumirMantenimientos,
} = require('./businessRules');

test('limits financial views to supervisors and manager creation to the owner', () => {
  assert.equal(puedeVerCostos('worker'), false);
  assert.equal(puedeVerCostos('manager'), true);
  assert.equal(puedeVerCostos('owner'), true);
  assert.equal(puedeAdministrarEquipo('worker'), false);
  assert.equal(puedeAdministrarEquipo('manager'), true);
  assert.equal(puedeAdministrarEquipo('owner'), true);
  assert.equal(puedeCrearGerentes('manager'), false);
  assert.equal(puedeCrearGerentes('owner'), true);
});

test('routes part size to the matching supplier group', () => {
  assert.equal(PROVEEDORES_POR_TAMANO.pequena, 'Proveedor de Piezas Pequeñas');
  assert.equal(PROVEEDORES_POR_TAMANO.mediana, 'Proveedor de Piezas Medianas');
  assert.equal(PROVEEDORES_POR_TAMANO.grande, 'Proveedor de Piezas Grandes');
});

test('requires a chosen owner password and individual worker PIN', () => {
  assert.equal(esClaveValida(''), false);
  assert.equal(esClaveValida('short'), false);
  assert.equal(esClaveValida('long-enough'), true);
  assert.equal(esPinTrabajadorValido('4852'), true);
  assert.equal(esPinTrabajadorValido('123'), false);
  assert.equal(esPinTrabajadorValido('12a4'), false);
});

test('creates worker accounts for owners and managers, but restricts manager accounts to owners', () => {
  const team = [];
  const worker = crearCuentaEquipo({
    equipo: team,
    rolActor: 'manager',
    rol: 'worker',
    nombre: 'Ana',
    usuario: 'ana.turno',
    pin: '4852',
    usuarioDueño: 'dueno',
  });
  assert.equal(worker.exito, true);
  assert.equal(worker.miembro.usuario, 'ana.turno');
  assert.equal(worker.miembro.pin, '4852');

  const manager = crearCuentaEquipo({
    equipo: team,
    rolActor: 'manager',
    rol: 'manager',
    nombre: 'Luis',
    usuario: 'luis',
    clave: 'password-segura',
    usuarioDueño: 'dueno',
  });
  assert.equal(manager.exito, false);

  const ownerManager = crearCuentaEquipo({
    equipo: team,
    rolActor: 'owner',
    rol: 'manager',
    nombre: 'Luis',
    usuario: 'luis',
    clave: 'password-segura',
    usuarioDueño: 'dueno',
  });
  assert.equal(ownerManager.exito, true);
  assert.equal(ownerManager.miembro.clave, 'password-segura');
});

test('rejects empty and duplicate usernames across account roles', () => {
  const team = [{ id: 'm1', rol: 'manager', nombre: 'Gerente', usuario: 'Jefe', clave: 'password-segura' }];
  const emptyUsername = crearCuentaEquipo({
    equipo: team,
    rolActor: 'owner',
    rol: 'worker',
    nombre: 'Ana',
    usuario: ' ',
    pin: '4852',
  });
  const duplicateUsername = crearCuentaEquipo({
    equipo: team,
    rolActor: 'manager',
    rol: 'worker',
    nombre: 'Ana',
    usuario: 'jEfE',
    pin: '4852',
  });
  const ownerUsername = crearCuentaEquipo({
    equipo: team,
    rolActor: 'owner',
    rol: 'worker',
    nombre: 'Ana',
    usuario: 'dueno',
    pin: '4852',
    usuarioDueño: 'DuEnO',
  });
  assert.equal(emptyUsername.exito, false);
  assert.equal(duplicateUsername.exito, false);
  assert.equal(ownerUsername.exito, false);
});

test('authenticates workers with username and PIN and forces legacy accounts to migrate uniquely', () => {
  const legacy = { id: 'w1', rol: 'worker', nombre: 'Ana Pérez', pin: '4852', requiereUsuario: true };
  const migration = migrarCuentaTrabajadorAntigua({
    equipo: [legacy],
    nombre: 'ana pérez',
    usuario: 'ana.turno',
    pin: '4852',
    usuarioDueño: 'dueno',
  });
  assert.equal(migration.exito, true);
  assert.equal(autenticarTrabajador(migration.equipoActualizado, 'ANA.TURNO', '4852').id, 'w1');
  assert.equal(autenticarTrabajador(migration.equipoActualizado, 'Ana Pérez', '4852'), null);
  assert.equal(migrarCuentaTrabajadorAntigua({
    equipo: [legacy, { ...legacy, id: 'w2' }],
    nombre: 'Ana Pérez',
    usuario: 'ana.turno',
    pin: '4852',
  }).exito, false);
});

test('normalizes legacy order states into the three operational filters', () => {
  assert.equal(normalizarEstadoPedido('En Tránsito'), 'En proceso');
  assert.equal(normalizarEstadoPedido('Recibido'), 'Confirmado');
  assert.equal(normalizarEstadoPedido('Cancelado'), 'Cancelado');
});

test('calculates only costs with configured rates and flags missing rates', () => {
  const result = resumirMantenimientos([
    { maquinaId: 'm1', piezaId: 'p1', horasDetenidas: 2, cantidadReemplazada: 3, piezasPerdidas: 8 },
    { maquinaId: 'm2', piezaId: 'p2', horasDetenidas: 1, cantidadReemplazada: 1, piezasPerdidas: 4 },
  ], { p1: 12 }, { m1: 50 });

  assert.deepEqual(result, {
    horasDetenidas: 3,
    piezasPerdidas: 12,
    piezasReemplazadas: 4,
    costoProduccionDetenida: 100,
    costoRefacciones: 36,
    registrosSinCostoProduccion: 1,
    registrosSinCostoPieza: 1,
  });
});
