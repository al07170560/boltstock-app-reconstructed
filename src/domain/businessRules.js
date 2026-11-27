const PROVEEDORES_POR_TAMANO = {
  pequena: 'Proveedor de Piezas Pequeñas',
  mediana: 'Proveedor de Piezas Medianas',
  grande: 'Proveedor de Piezas Grandes',
};

function puedeVerCostos(rol) {
  return rol === 'owner' || rol === 'manager';
}

function puedeAdministrarEquipo(rol) {
  return rol === 'owner';
}

function esClaveValida(clave) {
  return typeof clave === 'string' && clave.trim().length >= 8;
}

function esPinTrabajadorValido(pin) {
  return typeof pin === 'string' && /^\d{4,6}$/.test(pin);
}

function normalizarEstadoPedido(estado) {
  if (['Recibido', 'Confirmado'].includes(estado)) return 'Confirmado';
  if (['Cancelado', 'Cancelados'].includes(estado)) return 'Cancelado';
  return 'En proceso';
}

function resumirMantenimientos(registros, costosPiezas, costosMaquinas) {
  return registros.reduce((resumen, registro) => {
    const hours = Number(registro.horasDetenidas) || 0;
    const lostUnits = Number(registro.piezasPerdidas) || 0;
    const replaced = Number(registro.cantidadReemplazada) || 0;
    resumen.horasDetenidas += hours;
    resumen.piezasPerdidas += lostUnits;
    resumen.piezasReemplazadas += replaced;

    const hourlyRate = costosMaquinas[registro.maquinaId];
    if (hourlyRate === undefined) resumen.registrosSinCostoProduccion += hours > 0 ? 1 : 0;
    else resumen.costoProduccionDetenida += hours * hourlyRate;

    if (replaced > 0) {
      const pieceCost = costosPiezas[registro.piezaId];
      if (pieceCost === undefined) resumen.registrosSinCostoPieza += 1;
      else resumen.costoRefacciones += replaced * pieceCost;
    }
    return resumen;
  }, {
    horasDetenidas: 0,
    piezasPerdidas: 0,
    piezasReemplazadas: 0,
    costoProduccionDetenida: 0,
    costoRefacciones: 0,
    registrosSinCostoProduccion: 0,
    registrosSinCostoPieza: 0,
  });
}

module.exports = {
  PROVEEDORES_POR_TAMANO,
  puedeAdministrarEquipo,
  puedeVerCostos,
  esClaveValida,
  esPinTrabajadorValido,
  normalizarEstadoPedido,
  resumirMantenimientos,
};
