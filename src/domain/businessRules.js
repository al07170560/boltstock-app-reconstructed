const PROVEEDORES_POR_TAMANO = {
  pequena: 'Proveedor de Piezas Pequeñas',
  mediana: 'Proveedor de Piezas Medianas',
  grande: 'Proveedor de Piezas Grandes',
};

const CATEGORIAS_MERMA = ['rotas', 'fueraDeMedida', 'incompletas'];
const MAX_PLANTAS = 3;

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
    ...(rol === 'worker' ? { pin } : { clave: clave.trim() }),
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
  ));
  return coincidencias.length === 1 ? coincidencias[0] : null;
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

function crearRegistroMerma({
  piezasPerdidas,
  categoria,
  maquina,
  pieza,
  cantidad,
  causa,
  id,
  fecha,
  registradoPor,
}) {
  const categoriaMerma = piezasPerdidas?.[categoria];
  const cantidadValidada = typeof cantidad === 'string' && !cantidad.trim()
    ? Number.NaN
    : Number(cantidad);
  if (!CATEGORIAS_MERMA.includes(categoria) || !Array.isArray(categoriaMerma?.detalle)) {
    return { exito: false, mensaje: 'Selecciona una categoría de merma válida.' };
  }
  if (!maquina || !pieza || !Number.isInteger(cantidadValidada) || cantidadValidada < 1
    || typeof causa !== 'string' || !causa.trim()) {
    return { exito: false, mensaje: 'Elige una pieza e indica una cantidad y un motivo válidos.' };
  }

  const registro = {
    id,
    maquinaId: maquina.id,
    piezaId: pieza.id,
    sku: pieza.sku,
    nombre: pieza.nombre,
    unidad: pieza.unidad || 'unid.',
    cantidad: cantidadValidada,
    causa: causa.trim(),
    fecha,
    maquina: maquina.nombre,
    maquinaTag: maquina.tag,
    registradoPor,
  };
  return {
    exito: true,
    registro,
    piezasPerdidasActualizadas: {
      ...piezasPerdidas,
      [categoria]: {
        ...categoriaMerma,
        detalle: [registro, ...categoriaMerma.detalle],
      },
    },
  };
}

function agregarPlanta({ plantas, nombre, codigo, terminal }) {
  const lista = Array.isArray(plantas) ? plantas : [];
  if (lista.length >= MAX_PLANTAS) {
    return { exito: false, mensaje: `Solo se permiten máximo ${MAX_PLANTAS} plantas por empresa.` };
  }
  const nombreLimpio = typeof nombre === 'string' ? nombre.trim() : '';
  if (!nombreLimpio) {
    return { exito: false, mensaje: 'Ingresa el nombre o ubicación de la planta.' };
  }
  const indice = lista.length + 1;
  const codigoLimpio = typeof codigo === 'string' && codigo.trim()
    ? codigo.trim().toUpperCase()
    : `PLT-0${indice}`;
  const terminalLimpia = typeof terminal === 'string' && terminal.trim()
    ? terminal.trim().toUpperCase()
    : `TERM-0${indice}`;

  const planta = {
    id: `planta-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    nombre: nombreLimpio,
    codigo: codigoLimpio,
    terminal: terminalLimpia,
  };
  return { exito: true, planta, plantasActualizadas: [...lista, planta] };
}

function actualizarPlanta({ plantas, id, nombre, codigo }) {
  const lista = Array.isArray(plantas) ? plantas : [];
  const nombreLimpio = typeof nombre === 'string' ? nombre.trim() : '';
  if (!nombreLimpio) {
    return { exito: false, mensaje: 'El nombre de la planta no puede estar vacío.' };
  }
  const existe = lista.some((p) => p.id === id);
  if (!existe) {
    return { exito: false, mensaje: 'No se encontró la planta a actualizar.' };
  }
  const plantasActualizadas = lista.map((p) => (
    p.id === id
      ? {
          ...p,
          nombre: nombreLimpio,
          codigo: typeof codigo === 'string' && codigo.trim() ? codigo.trim().toUpperCase() : p.codigo,
        }
      : p
  ));
  return { exito: true, plantasActualizadas };
}

function eliminarPlanta({ plantas, id }) {
  const lista = Array.isArray(plantas) ? plantas : [];
  if (lista.length <= 1) {
    return { exito: false, mensaje: 'Debe existir al menos una planta activa en la empresa.' };
  }
  const plantasActualizadas = lista.filter((p) => p.id !== id);
  if (plantasActualizadas.length === lista.length) {
    return { exito: false, mensaje: 'No se encontró la planta seleccionada.' };
  }
  return { exito: true, plantasActualizadas };
}

function formatearFechaDMY(fecha = new Date()) {
  if (typeof fecha === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(fecha.trim())) {
    return fecha.trim();
  }
  const d = fecha instanceof Date ? fecha : new Date(fecha);
  if (Number.isNaN(d.getTime())) return '';
  const dia = String(d.getDate()).padStart(2, '0');
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const anio = String(d.getFullYear());
  return `${dia}/${mes}/${anio}`;
}

function sumarDiasDMY(dias = 3, base = new Date()) {
  const d = new Date(base.getTime());
  d.setDate(d.getDate() + (Number(dias) || 0));
  const dia = String(d.getDate()).padStart(2, '0');
  const mes = String(d.getMonth() + 1).padStart(2, '0');
  const anio = String(d.getFullYear());
  return { dia, mes, anio, texto: `${dia}/${mes}/${anio}` };
}

function validarFechaDMY(dia, mes, anio) {
  const d = Number(dia);
  const m = Number(mes);
  const y = Number(anio);
  if (!Number.isInteger(d) || !Number.isInteger(m) || !Number.isInteger(y)) return null;
  if (y < 2024 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const testDate = new Date(y, m - 1, d);
  if (
    testDate.getFullYear() !== y
    || testDate.getMonth() !== m - 1
    || testDate.getDate() !== d
  ) {
    return null;
  }
  return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
}

module.exports = {
  PROVEEDORES_POR_TAMANO,
  CATEGORIAS_MERMA,
  MAX_PLANTAS,
  puedeAdministrarEquipo,
  puedeCrearGerentes,
  puedeVerCostos,
  esClaveValida,
  normalizarUsuario,
  usuarioDisponible,
  esPinTrabajadorValido,
  crearCuentaEquipo,
  autenticarTrabajador,
  normalizarEstadoPedido,
  resumirMantenimientos,
  crearRegistroMerma,
  agregarPlanta,
  actualizarPlanta,
  eliminarPlanta,
  formatearFechaDMY,
  sumarDiasDMY,
  validarFechaDMY,
};
