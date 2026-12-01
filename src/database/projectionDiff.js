// Compara las filas que ya existen en SQLite contra las que la app necesita
// ahora mismo, para que cada operación escriba solo lo que cambió en vez de
// borrar la tabla completa y reinsertarla. Es una función pura: no toca
// SQLite, por eso se puede probar con node --test sin una base real.

function normalizarValor(valor) {
  if (valor === undefined || valor === null) return null;
  if (typeof valor === 'boolean') return valor ? 1 : 0;
  return valor;
}

function filasIguales(actual, deseada, columnas) {
  return columnas.every((columna) => normalizarValor(actual[columna]) === normalizarValor(deseada[columna]));
}

// currentRows / desiredRows: arreglos de objetos plano (una fila = un objeto).
// columnas: lista de columnas a comparar (además de idKey). Si se omite, se
// comparan todas las claves presentes en la fila deseada.
function diffRows(currentRows, desiredRows, { idKey = 'id', columnas } = {}) {
  const actuales = Array.isArray(currentRows) ? currentRows : [];
  const deseadas = Array.isArray(desiredRows) ? desiredRows : [];

  const actualesPorId = new Map(actuales.map((fila) => [fila[idKey], fila]));
  const deseadasPorId = new Set(deseadas.map((fila) => fila[idKey]));

  const aBorrar = actuales
    .filter((fila) => !deseadasPorId.has(fila[idKey]))
    .map((fila) => fila[idKey]);

  const aInsertar = [];
  const aActualizar = [];

  deseadas.forEach((filaDeseada) => {
    const filaActual = actualesPorId.get(filaDeseada[idKey]);
    const columnasAComparar = columnas || Object.keys(filaDeseada);
    if (!filaActual) {
      aInsertar.push(filaDeseada);
      return;
    }
    if (!filasIguales(filaActual, filaDeseada, columnasAComparar)) {
      aActualizar.push(filaDeseada);
    }
  });

  return { aBorrar, aInsertar, aActualizar };
}

module.exports = { diffRows, normalizarValor };
