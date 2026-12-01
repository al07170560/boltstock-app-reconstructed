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

// Busca una pieza por SKU en todo el catálogo (todas las máquinas). El SKU es
// único en todo el catálogo (ver schema.sql / migración Postgres 02), así que
// esta búsqueda nunca es ambigua: encuentra como máximo una coincidencia.
function buscarPiezaPorSku(maquinas, sku) {
  const buscado = typeof sku === 'string' ? sku.trim().toUpperCase() : '';
  if (!buscado || !Array.isArray(maquinas)) return null;
  for (const maquina of maquinas) {
    const pieza = (maquina.piezas || []).find(
      (p) => typeof p.sku === 'string' && p.sku.trim().toUpperCase() === buscado
    );
    if (pieza) return { maquina, pieza };
  }
  return null;
}

// Da de alta en el catálogo un código que llegó en un pedido pero que no
// corresponde a ninguna pieza existente (SKU libre, igual que CP-MER-04 en la
// captura de mermas). En vez de perder las unidades recibidas, se crea una
// pieza nueva adjunta a la primera máquina disponible -la misma convención ya
// usada para datos históricos en relationalProjection.ensurePart- y se marca
// como pendiente de reclasificar.
function crearPiezaDesdeCodigoLibre({ maquinas, sku, nombre, cantidad, tamano }) {
  const maquinaDestino = Array.isArray(maquinas) ? maquinas[0] : null;
  const skuLimpio = typeof sku === 'string' ? sku.trim().toUpperCase() : '';
  if (!maquinaDestino || !skuLimpio) return null;
  const pieza = {
    id: `pieza-libre-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    sku: skuLimpio,
    nombre: (typeof nombre === 'string' && nombre.trim()) || skuLimpio,
    stock: Math.max(0, Number(cantidad) || 0),
    stockMinimo: 0,
    unidad: 'Piezas',
    tamano: ['pequena', 'mediana', 'grande'].includes(tamano) ? tamano : null,
    sinCatalogar: true,
  };
  return { maquinaId: maquinaDestino.id, pieza };
}

// Aplica la recepción de un pedido al catálogo: suma el stock recibido a la
// pieza correspondiente de cada línea, identificándola por id cuando el
// pedido ya lo guarda y, si no, por SKU (ya es seguro porque el SKU es único
// en todo el catálogo). Si el código no existe en ningún lado -pedido creado
// con un SKU libre que nunca se catalogó- da de alta la pieza en vez de
// perder las unidades recibidas. No decide por nombre: evita adivinar entre
// coincidencias ambiguas.
function recibirPedidoEnCatalogo({ maquinas, pedido, fecha }) {
  if (!pedido) return { exito: false, mensaje: 'No se encontró el pedido indicado.' };
  if (['Confirmado', 'Recibido', 'Cancelado'].includes(pedido.estado)) {
    // Ya se procesó antes: no reaplicar el movimiento (reintentos seguros).
    return { exito: true, aplicado: false, maquinasActualizadas: maquinas, pedidoActualizado: pedido };
  }

  const maquinasActualizadas = (maquinas || []).map((maquina) => ({
    ...maquina,
    piezas: (maquina.piezas || []).map((pieza) => ({ ...pieza })),
  }));
  const porId = new Map();
  maquinasActualizadas.forEach((maquina) => {
    maquina.piezas.forEach((pieza) => porId.set(pieza.id, { maquina, pieza }));
  });

  (pedido.items || []).forEach((item) => {
    const cantidad = Number(item.cantidad) || 0;
    if (cantidad <= 0) return;

    let objetivo = item.piezaId ? porId.get(item.piezaId) : null;
    if (!objetivo) {
      const porSku = buscarPiezaPorSku(maquinasActualizadas, item.sku);
      if (porSku) objetivo = porSku;
    }

    if (objetivo) {
      objetivo.pieza.stock = (Number(objetivo.pieza.stock) || 0) + cantidad;
      return;
    }

    const creado = crearPiezaDesdeCodigoLibre({
      maquinas: maquinasActualizadas,
      sku: item.sku,
      nombre: item.nombre,
      cantidad,
      tamano: item.tamano,
    });
    if (!creado) return;
    const maquinaDestino = maquinasActualizadas.find((m) => m.id === creado.maquinaId);
    maquinaDestino.piezas.push(creado.pieza);
    porId.set(creado.pieza.id, { maquina: maquinaDestino, pieza: creado.pieza });
  });

  const pedidoActualizado = { ...pedido, estado: 'Confirmado', fechaRecepcion: fecha };
  return { exito: true, aplicado: true, maquinasActualizadas, pedidoActualizado };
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
  buscarPiezaPorSku,
  crearPiezaDesdeCodigoLibre,
  recibirPedidoEnCatalogo,
};
