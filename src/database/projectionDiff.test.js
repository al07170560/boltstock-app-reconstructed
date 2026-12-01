const test = require('node:test');
const assert = require('node:assert/strict');
const { diffRows } = require('./projectionDiff');

test('marks only the missing row for deletion when nothing else changed', () => {
  const actuales = [
    { id: 'a', stock: 5 },
    { id: 'b', stock: 2 },
  ];
  const deseadas = [{ id: 'a', stock: 5 }];
  const diff = diffRows(actuales, deseadas);
  assert.deepEqual(diff.aBorrar, ['b']);
  assert.deepEqual(diff.aInsertar, []);
  assert.deepEqual(diff.aActualizar, []);
});

test('marks a brand new row for insertion, not update', () => {
  const diff = diffRows([], [{ id: 'nuevo', stock: 1 }]);
  assert.deepEqual(diff.aBorrar, []);
  assert.deepEqual(diff.aInsertar, [{ id: 'nuevo', stock: 1 }]);
  assert.deepEqual(diff.aActualizar, []);
});

test('marks a changed row for update instead of delete+insert', () => {
  const actuales = [{ id: 'a', stock: 5, nombre: 'Pieza' }];
  const deseadas = [{ id: 'a', stock: 8, nombre: 'Pieza' }];
  const diff = diffRows(actuales, deseadas);
  assert.deepEqual(diff.aBorrar, []);
  assert.deepEqual(diff.aInsertar, []);
  assert.deepEqual(diff.aActualizar, [{ id: 'a', stock: 8, nombre: 'Pieza' }]);
});

test('produces an empty diff when nothing changed (no-op write)', () => {
  const filas = [{ id: 'a', stock: 5 }, { id: 'b', stock: 2 }];
  const diff = diffRows(filas, filas.map((f) => ({ ...f })));
  assert.deepEqual(diff.aBorrar, []);
  assert.deepEqual(diff.aInsertar, []);
  assert.deepEqual(diff.aActualizar, []);
});

test('treats SQLite 0/1 and JS booleans as equal so activa does not flap on every write', () => {
  const actuales = [{ id: 'planta-1', activa: 1 }];
  const deseadas = [{ id: 'planta-1', activa: true }];
  const diff = diffRows(actuales, deseadas);
  assert.deepEqual(diff.aActualizar, []);
});

test('treats undefined and null as equivalent for optional columns', () => {
  const actuales = [{ id: 'm-1', pieza_id: null }];
  const deseadas = [{ id: 'm-1', pieza_id: undefined }];
  const diff = diffRows(actuales, deseadas);
  assert.deepEqual(diff.aActualizar, []);
});

test('only compares the requested columns, ignoring extra fields', () => {
  const actuales = [{ id: 'a', stock: 5, calculadoEnMemoria: 'x' }];
  const deseadas = [{ id: 'a', stock: 5, calculadoEnMemoria: 'y' }];
  const diff = diffRows(actuales, deseadas, { columnas: ['stock'] });
  assert.deepEqual(diff.aActualizar, []);
});
