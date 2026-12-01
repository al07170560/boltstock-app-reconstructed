const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizarEstadoPedido,
  CATEGORIAS_MERMA,
  MAX_PLANTAS,
  puedeAdministrarEquipo,
  puedeCrearGerentes,
  puedeVerCostos,
  PROVEEDORES_POR_TAMANO,
  esClaveValida,
  esPinTrabajadorValido,
  crearCuentaEquipo,
  autenticarTrabajador,
  resumirMantenimientos,
  crearRegistroMerma,
  agregarPlanta,
  actualizarPlanta,
  eliminarPlanta,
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

test('authenticates workers with username and PIN, not their display name', () => {
  const team = [{ id: 'w1', rol: 'worker', nombre: 'Ana Pérez', usuario: 'ana.turno', pin: '4852' }];
  assert.equal(autenticarTrabajador(team, 'ANA.TURNO', '4852').id, 'w1');
  assert.equal(autenticarTrabajador(team, 'Ana Pérez', '4852'), null);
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

test('adds merma records to one of the three selected categories without mutating existing data', () => {
  const piezasPerdidas = {
    rotas: { titulo: 'Piezas Rotas / Dañadas', detalle: [{ id: 'old', cantidad: 2 }] },
    fueraDeMedida: { titulo: 'Fuera de Medida / Tolerancia', detalle: [] },
    incompletas: { titulo: 'Llegaron Incompletas / Faltantes', detalle: [] },
  };
  const result = crearRegistroMerma({
    piezasPerdidas,
    categoria: 'fueraDeMedida',
    maquina: { id: 'm1', nombre: 'Cortadora láser', tag: 'CNC-01' },
    pieza: { id: 'p1', nombre: 'Lente', sku: 'SKU-801' },
    cantidad: '3',
    causa: 'No cumple tolerancia',
    id: 'merma-1',
    fecha: '2026-11-27T15:00:00.000Z',
    registradoPor: 'Ana',
  });

  assert.equal(result.exito, true);
  assert.deepEqual(CATEGORIAS_MERMA, ['rotas', 'fueraDeMedida', 'incompletas']);
  assert.deepEqual(result.piezasPerdidasActualizadas.fueraDeMedida.detalle, [{
    id: 'merma-1',
    maquinaId: 'm1',
    piezaId: 'p1',
    sku: 'SKU-801',
    nombre: 'Lente',
    unidad: 'unid.',
    cantidad: 3,
    causa: 'No cumple tolerancia',
    fecha: '2026-11-27T15:00:00.000Z',
    maquina: 'Cortadora láser',
    maquinaTag: 'CNC-01',
    registradoPor: 'Ana',
  }]);
  assert.equal(result.piezasPerdidasActualizadas.rotas.detalle[0].id, 'old');
  assert.deepEqual(piezasPerdidas.fueraDeMedida.detalle, []);
});

test('rejects invalid merma categories, quantities, and missing reasons', () => {
  const piezasPerdidas = {
    rotas: { detalle: [] },
    fueraDeMedida: { detalle: [] },
    incompletas: { detalle: [] },
  };
  const base = {
    piezasPerdidas,
    maquina: { id: 'm1', nombre: 'Cortadora láser', tag: 'CNC-01' },
    pieza: { nombre: 'Lente', sku: 'SKU-801' },
    cantidad: '1',
    causa: 'Dañada',
    id: 'merma-1',
    fecha: '2026-11-27T15:00:00.000Z',
    registradoPor: 'Ana',
  };

  assert.equal(crearRegistroMerma({ ...base, categoria: 'otra' }).exito, false);
  assert.equal(crearRegistroMerma({ ...base, categoria: 'rotas', cantidad: '0' }).exito, false);
  assert.equal(crearRegistroMerma({ ...base, categoria: 'rotas', causa: ' ' }).exito, false);
});

test('enforces a maximum of 3 plants per company and at least 1 active plant', () => {
  assert.equal(MAX_PLANTAS, 3);
  let plantas = [{ id: 'p1', nombre: 'Planta 1', codigo: 'PLT-01', terminal: 'TERM-01' }];

  const p2 = agregarPlanta({ plantas, nombre: 'Planta 2', codigo: 'PLT-02' });
  assert.equal(p2.exito, true);
  plantas = p2.plantasActualizadas;

  const p3 = agregarPlanta({ plantas, nombre: 'Planta 3', codigo: 'PLT-03' });
  assert.equal(p3.exito, true);
  plantas = p3.plantasActualizadas;
  assert.equal(plantas.length, 3);

  const p4 = agregarPlanta({ plantas, nombre: 'Planta 4' });
  assert.equal(p4.exito, false);

  const edit = actualizarPlanta({ plantas, id: 'p1', nombre: 'Planta Norte', codigo: 'PLT-N' });
  assert.equal(edit.exito, true);
  assert.equal(edit.plantasActualizadas[0].nombre, 'Planta Norte');

  const del1 = eliminarPlanta({ plantas, id: p2.planta.id });
  assert.equal(del1.exito, true);
  const del2 = eliminarPlanta({ plantas: del1.plantasActualizadas, id: p3.planta.id });
  assert.equal(del2.exito, true);
  const delLast = eliminarPlanta({ plantas: del2.plantasActualizadas, id: 'p1' });
  assert.equal(delLast.exito, false);
});
