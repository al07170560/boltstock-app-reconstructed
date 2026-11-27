const PROVEEDORES_POR_TAMANO = {
  pequena: 'Proveedor de Piezas Pequeñas',
  mediana: 'Proveedor de Piezas Medianas',
  grande: 'Proveedor de Piezas Grandes',
};

function puedeVerCostos(rol) {
  return rol === 'owner' || rol === 'manager';
}

function puedeAdministrarEquipo(rol) {
  return rol === 'owner' || rol === 'manager';
}

function puedeCrearGerentes(rol) {
  return rol === 'owner';
}

function esClaveValida(clave) {
  return typeof clave === 'string' && clave.trim().length >= 8;
}

function normalizarUsuario(usuario) {
  return typeof usuario === 'string' ? usuario.trim().toLocaleLowerCase() : '';
}

function esPinTrabajadorValido(pin) {
  return typeof pin === 'string' && /^\d{4,6}$/.test(pin);
}

function usuarioDisponible(equipo, usuario, usuarioDueño) {
  const normalizado = normalizarUsuario(usuario);
  if (!normalizado || normalizarUsuario(usuarioDueño) === normalizado) return false;
  return !equipo.some((miembro) => normalizarUsuario(miembro.usuario) === normalizado);
}

function crearCuentaEquipo({ equipo, rolActor, rol, nombre, usuario, clave, pin, usuarioDueño }) {
  if (!puedeAdministrarEquipo(rolActor)) {
    return { exito: false, mensaje: 'No tienes permiso para administrar el equipo.' };
  }
  if (rol === 'manager' && !puedeCrearGerentes(rolActor)) {
    return { exito: false, mensaje: 'Solo el dueño puede crear cuentas de gerente.' };
  }

  const nombreLimpio = typeof nombre === 'string' ? nombre.trim() : '';
  const usuarioLimpio = typeof usuario === 'string' ? usuario.trim() : '';
  if (!nombreLimpio || !['worker', 'manager'].includes(rol)) {
    return { exito: false, mensaje: 'Ingresa un nombre y un tipo de cuenta válido.' };
  }
  if (!usuarioLimpio) {
    return { exito: false, mensaje: 'Cada cuenta necesita un usuario.' };
  }
  if (!usuarioDisponible(equipo, usuarioLimpio, usuarioDueño)) {
    return { exito: false, mensaje: 'Ese usuario ya está asignado a otra cuenta.' };
  }
  if (rol === 'worker' && !esPinTrabajadorValido(pin)) {
    return { exito: false, mensaje: 'El PIN del trabajador debe tener entre 4 y 6 dígitos.' };
  }
  if (rol === 'manager' && !esClaveValida(clave)) {
    return { exito: false, mensaje: 'La contraseña del gerente debe tener al menos 8 caracteres.' };
  }

  const miembro = {
    id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    rol,
    nombre: nombreLimpio,
    usuario: usuarioLimpio,
    ...(rol === 'worker' ? { pin, requiereUsuario: false } : { clave: clave.trim() }),
  };
  return { exito: true, miembro, equipoActualizado: [...equipo, miembro] };
}

function autenticarTrabajador(equipo, usuario, pin) {
  const usuarioBuscado = normalizarUsuario(usuario);
  if (!usuarioBuscado || !esPinTrabajadorValido(pin)) return null;
  const coincidencias = equipo.filter((miembro) => (
    miembro.rol === 'worker'
    && normalizarUsuario(miembro.usuario) === usuarioBuscado
    && miembro.pin === pin
    && !miembro.requiereUsuario
  ));
  return coincidencias.length === 1 ? coincidencias[0] : null;
}

function migrarCuentaTrabajadorAntigua({ equipo, nombre, usuario, pin, usuarioDueño }) {
  const nombreBuscado = typeof nombre === 'string' ? nombre.trim().toLocaleLowerCase() : '';
  const usuarioLimpio = typeof usuario === 'string' ? usuario.trim() : '';
  if (!nombreBuscado || !esPinTrabajadorValido(pin) || !usuarioLimpio) {
    return { exito: false, mensaje: 'Ingresa el nombre y PIN antiguos, además de un usuario nuevo.' };
  }
  const candidatas = equipo.filter((miembro) => (
    miembro.rol === 'worker'
    && !normalizarUsuario(miembro.usuario)
    && miembro.nombre.trim().toLocaleLowerCase() === nombreBuscado
    && miembro.pin === pin
  ));
  if (candidatas.length !== 1) {
    return { exito: false, mensaje: 'No se encontró una cuenta antigua única. Pide al dueño o gerente que la revise.' };
  }
  if (!usuarioDisponible(equipo, usuarioLimpio, usuarioDueño)) {
    return { exito: false, mensaje: 'Ese usuario ya está asignado a otra cuenta.' };
  }

  const cuentaAntigua = candidatas[0];
  const cuentaMigrada = { ...cuentaAntigua, usuario: usuarioLimpio, requiereUsuario: false };
  return {
    exito: true,
    miembro: cuentaMigrada,
    equipoActualizado: equipo.map((miembro) => (
      miembro.id === cuentaAntigua.id ? cuentaMigrada : miembro
    )),
  };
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
  puedeCrearGerentes,
  puedeVerCostos,
  esClaveValida,
  normalizarUsuario,
  usuarioDisponible,
  esPinTrabajadorValido,
  crearCuentaEquipo,
  autenticarTrabajador,
  migrarCuentaTrabajadorAntigua,
  normalizarEstadoPedido,
  resumirMantenimientos,
};
