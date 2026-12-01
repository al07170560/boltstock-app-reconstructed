const test = require('node:test');
const assert = require('node:assert/strict');
const { STORAGE_KEYS } = require('./keys');
const { buildRelationalProjection } = require('./relationalProjection');

function createState(overrides = {}) {
  return {
    [STORAGE_KEYS.EMPRESA]: { id: 'plant-1' },
    [STORAGE_KEYS.EMPRESA_INFO]: { id: 'company-1', nombre: 'Company', sector: 'Manufactura' },
    [STORAGE_KEYS.PLANTAS]: [
      { id: 'plant-1', nombre: 'Plant', codigo: 'PL-1', terminal: 'TERM-1' },
    ],
    [STORAGE_KEYS.MAQUINAS]: [
      {
        id: 'machine-1',
        tag: 'M-1',
        nombre: 'Machine',
        piezas: [{ id: 'part-1', sku: 'SKU-1', nombre: 'Part', stock: 5, stockMinimo: 2 }],
      },
    ],
    [STORAGE_KEYS.MERMAS]: {
      rotas: { detalle: [] },
      fueraDeMedida: { detalle: [] },
      incompletas: { detalle: [] },
    },
    [STORAGE_KEYS.PEDIDOS]: [],
    [STORAGE_KEYS.MANTENIMIENTOS]: [],
    [STORAGE_KEYS.COSTOS_PIEZAS]: {},
    [STORAGE_KEYS.COSTOS_MAQUINAS]: {},
    ...overrides,
  };
}

test('projects current application data into linked SQLite rows', () => {
  const state = createState({
    [STORAGE_KEYS.MERMAS]: {
      rotas: {
        detalle: [{
          id: 'loss-1',
          piezaId: 'part-1',
          sku: 'SKU-1',
          cantidad: 2,
          causa: 'Dañada',
          fecha: '2026-11-27',
        }],
      },
      fueraDeMedida: { detalle: [] },
      incompletas: { detalle: [] },
    },
    [STORAGE_KEYS.PEDIDOS]: [{
      id: 'order-1',
      codigo: 'ORD-1',
      proveedor: 'Supplier',
      estado: 'Recibido',
      fecha: '27/11/2026',
      fechaLlegada: '28/11/2026',
      items: [{ sku: 'SKU-1', nombre: 'Part', cantidad: 3 }],
    }],
    [STORAGE_KEYS.COSTOS_PIEZAS]: { 'part-1': 12.5 },
  });
  const projection = buildRelationalProjection(state);

  assert.equal(projection.plants[0].empresa_id, 'company-1');
  assert.equal(projection.machines[0].planta_id, 'plant-1');
  assert.equal(projection.parts[0].costo_unitario, 12.5);
  assert.equal(projection.mermas[0].pieza_id, 'part-1');
  assert.equal(projection.pedidos[0].estado, 'Confirmado');
  assert.equal(projection.pedidoItems[0].pieza_id, 'part-1');
  assert.equal(projection.pedidoItems[0].cantidad, 3);
});

test('preserves legacy merma rows whose pieces are absent from the current catalog', () => {
  const state = createState({
    [STORAGE_KEYS.MERMAS]: {
      rotas: {
        detalle: [{
          id: 'legacy-loss',
          maquinaId: 'legacy-machine',
          maquina: 'Historical machine',
          maquinaTag: 'LEGACY-M',
          sku: 'OLD-SKU',
          nombre: 'Historical part',
          cantidad: 1,
          causa: 'Registro antiguo',
          fecha: '2026-01-01',
        }],
      },
      fueraDeMedida: { detalle: [] },
      incompletas: { detalle: [] },
    },
  });
  const projection = buildRelationalProjection(state);

  assert.equal(projection.machines.some((machine) => machine.id === 'legacy-machine'), true);
  assert.equal(projection.parts.some((part) => part.sku === 'OLD-SKU'), true);
  assert.equal(projection.mermas[0].pieza_id, 'legacy-rotas-legacy-loss');
});

test('preserves legacy orders without an arrival date using their creation date', () => {
  const state = createState({
    [STORAGE_KEYS.PEDIDOS]: [{
      id: 'ped-1795209073226',
      codigo: 'BS-LEGACY-001',
      fecha: '20/11/2026',
      estado: 'En proceso',
      proveedor: 'Legacy Supplier',
      items: [
        { sku: 'LEGACY-SKU-1', nombre: 'Part one', cantidad: 2 },
        { sku: 'LEGACY-SKU-2', nombre: 'Part two', cantidad: 1 },
      ],
    }],
  });
  const projection = buildRelationalProjection(state);

  assert.equal(projection.pedidos.length, 1);
  assert.equal(projection.pedidos[0].id, 'ped-1795209073226');
  assert.equal(projection.pedidos[0].fecha_creacion, '20/11/2026');
  assert.equal(projection.pedidos[0].fecha_llegada, '20/11/2026');
  assert.deepEqual(
    projection.pedidoItems.map(({ sku, nombre, cantidad }) => ({ sku, nombre, cantidad })),
    [
      { sku: 'LEGACY-SKU-1', nombre: 'Part one', cantidad: 2 },
      { sku: 'LEGACY-SKU-2', nombre: 'Part two', cantidad: 1 },
    ]
  );
});

test('accepts historical snake-case order date aliases and falls back to fechaCreacion', () => {
  const state = createState({
    [STORAGE_KEYS.PEDIDOS]: [
      {
        id: 'legacy-snake-dates',
        codigo: 'BS-LEGACY-002',
        fecha_creacion: '01/11/2026',
        fecha_llegada: '05/11/2026',
        estado: 'En proceso',
        proveedor: 'Legacy Supplier',
        items: [],
      },
      {
        id: 'legacy-created-date',
        codigo: 'BS-LEGACY-003',
        fechaCreacion: '07/11/2026',
        estado: 'En proceso',
        proveedor: 'Legacy Supplier',
        items: [],
      },
    ],
  });
  const projection = buildRelationalProjection(state);

  assert.equal(projection.pedidos[0].fecha_creacion, '01/11/2026');
  assert.equal(projection.pedidos[0].fecha_llegada, '05/11/2026');
  assert.equal(projection.pedidos[1].fecha_creacion, '07/11/2026');
  assert.equal(projection.pedidos[1].fecha_llegada, '07/11/2026');
});

test('rejects invalid inventory values instead of dropping them during migration', () => {
  const state = createState({
    [STORAGE_KEYS.MAQUINAS]: [{
      id: 'machine-1',
      tag: 'M-1',
      nombre: 'Machine',
      piezas: [{ id: 'part-1', sku: 'SKU-1', nombre: 'Part', stock: -1 }],
    }],
  });

  assert.throws(() => buildRelationalProjection(state), /stock pieza part-1/);
});
