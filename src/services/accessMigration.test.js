const test = require('node:test');
const assert = require('node:assert/strict');
const { ejecutarLimpiezaDeAccesos } = require('./accessMigration');

function createMemoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  let removeCount = 0;
  return {
    values,
    get removeCount() { return removeCount; },
    async getItem(key) {
      return values.get(key) ?? null;
    },
    async getItemResult(key) {
      return { exito: true, valor: values.get(key) ?? null };
    },
    async setItem(key, value) {
      values.set(key, value);
      return true;
    },
    async multiRemove(keys) {
      removeCount += 1;
      keys.forEach((key) => values.delete(key));
      return true;
    },
  };
}

test('one-time access migration and forced reset remove only credentials', async () => {
  const storage = createMemoryStorage({
    owner: '{"usuario":"old"}',
    team: '[{"usuario":"old-worker"}]',
    inventory: '[{"stock":7}]',
    orders: '[{"status":"open"}]',
    maintenance: '[{"hours":2}]',
    costs: '{"hourlyRate":50}',
    preferences: '{"plant":"North"}',
  });
  const options = {
    claveVersion: 'auth-migration-version',
    version: 1,
    clavesAcceso: ['owner', 'team'],
  };

  const first = await ejecutarLimpiezaDeAccesos(storage, options);
  assert.equal(first.exito, true);
  assert.equal(first.limpiezaRealizada, true);
  assert.equal(storage.values.has('owner'), false);
  assert.equal(storage.values.has('team'), false);
  assert.equal(storage.values.get('inventory'), '[{"stock":7}]');
  assert.equal(storage.values.get('orders'), '[{"status":"open"}]');
  assert.equal(storage.values.get('maintenance'), '[{"hours":2}]');
  assert.equal(storage.values.get('costs'), '{"hourlyRate":50}');
  assert.equal(storage.values.get('preferences'), '{"plant":"North"}');

  const second = await ejecutarLimpiezaDeAccesos(storage, options);
  assert.equal(second.exito, true);
  assert.equal(second.limpiezaRealizada, false);
  assert.equal(storage.removeCount, 1);

  storage.values.set('owner', '{"usuario":"new"}');
  storage.values.set('team', '[]');
  const reset = await ejecutarLimpiezaDeAccesos(storage, { ...options, forzar: true });
  assert.equal(reset.exito, true);
  assert.equal(reset.limpiezaRealizada, true);
  assert.equal(storage.values.has('owner'), false);
  assert.equal(storage.values.has('team'), false);
  assert.equal(storage.values.get('inventory'), '[{"stock":7}]');
  assert.equal(storage.values.get('orders'), '[{"status":"open"}]');
  assert.equal(storage.values.get('maintenance'), '[{"hours":2}]');
  assert.equal(storage.values.get('costs'), '{"hourlyRate":50}');
  assert.equal(storage.values.get('preferences'), '{"plant":"North"}');
  assert.equal(storage.values.get('auth-migration-version'), '1');
});
