const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizarEstadoPedido,
  puedeAdministrarEquipo,
  puedeVerCostos,
  PROVEEDORES_POR_TAMANO,
  esClaveValida,
  esPinTrabajadorValido,
  resumirMantenimientos,
} = require('./businessRules');

test('limits financial views to owner and manager and team administration to owner', () => {
  assert.equal(puedeVerCostos('worker'), false);
  assert.equal(puedeVerCostos('manager'), true);
  assert.equal(puedeVerCostos('owner'), true);
  assert.equal(puedeAdministrarEquipo('manager'), false);
  assert.equal(puedeAdministrarEquipo('owner'), true);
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
