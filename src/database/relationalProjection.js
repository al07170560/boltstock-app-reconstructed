const { STORAGE_KEYS } = require('./keys');

const MERMA_CATEGORIES = ['rotas', 'fueraDeMedida', 'incompletas'];
const ALLOWED_SIZES = new Set(['pequena', 'mediana', 'grande']);

function requireArray(value, label) {
  if (!Array.isArray(value)) throw new Error(`El dato ${label} debe ser una lista.`);
  return value;
}

function requiredText(value, label) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`Falta el valor requerido ${label}.`);
  }
  return value.trim();
}

function firstOptionalText(values, label) {
  for (const value of values) {
    if (value == null || (typeof value === 'string' && !value.trim())) continue;
    if (typeof value !== 'string') {
      throw new Error(`El valor ${label} debe ser texto.`);
    }
    return value.trim();
  }
  return null;
}

function requireRecord(value, label) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`El dato ${label} debe ser un objeto.`);
  }
  return value;
}

function numericValue(value, label, { integer = false, minimum = 0 } = {}) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < minimum || (integer && !Number.isInteger(parsed))) {
    throw new Error(`El valor ${label} no es válido.`);
  }
  return parsed;
}

function normalizeOrderStatus(status) {
  if (status === 'Recibido' || status === 'Confirmado') return 'Confirmado';
  if (status === 'Cancelado' || status === 'Cancelados') return 'Cancelado';
  return 'En proceso';
}

function buildRelationalProjection(state) {
  const companyData = state[STORAGE_KEYS.EMPRESA_INFO];
  if (!companyData || typeof companyData !== 'object') {
    throw new Error('Los datos de empresa no tienen un formato válido.');
  }
  const company = {
    id: requiredText(companyData.id, 'empresa.id'),
    nombre: requiredText(companyData.nombre, 'empresa.nombre'),
    sector: requiredText(companyData.sector, 'empresa.sector'),
  };
  const selectedData = requireRecord(state[STORAGE_KEYS.EMPRESA], 'planta seleccionada');
  const plants = requireArray(state[STORAGE_KEYS.PLANTAS], 'plantas').map((plant) => ({
    id: requiredText(plant?.id, 'planta.id'),
    empresa_id: company.id,
    nombre: requiredText(plant?.nombre, 'planta.nombre'),
    codigo: requiredText(plant?.codigo, 'planta.codigo'),
    terminal: requiredText(plant?.terminal, 'planta.terminal'),
    activa: plant?.activa === false ? 0 : 1,
  }));
  if (plants.length === 0 || plants.length > 3) throw new Error('La base requiere entre una y tres plantas.');
  const plantIds = new Set(plants.map((plant) => plant.id));
  if (!plantIds.has(selectedData.id)) throw new Error('La planta seleccionada no existe en el catálogo.');
  const selectedPlantId = selectedData.id;
  const defaultPlantId = plants[0].id;

  const machineInput = requireArray(state[STORAGE_KEYS.MAQUINAS], 'máquinas');
  const machines = [];
  const parts = [];
  const machineById = new Map();
  const partById = new Map();
  const partBySku = new Map();
  const partCosts = requireRecord(state[STORAGE_KEYS.COSTOS_PIEZAS], 'costos de piezas');
  const machineCosts = requireRecord(state[STORAGE_KEYS.COSTOS_MAQUINAS], 'costos de máquinas');
  Object.entries(partCosts).forEach(([id, value]) => numericValue(value, `costo pieza ${id}`));
  Object.entries(machineCosts).forEach(([id, value]) => numericValue(value, `costo máquina ${id}`));

  machineInput.forEach((machine) => {
    const row = {
      id: requiredText(machine?.id, 'máquina.id'),
      planta_id: plantIds.has(machine?.plantaId) ? machine.plantaId : defaultPlantId,
      tag: requiredText(machine?.tag, 'máquina.tag'),
      nombre: requiredText(machine?.nombre, 'máquina.nombre'),
      detalles: typeof machine?.detalles === 'string' ? machine.detalles : null,
      costo_hora_detenida: machineCosts[machine?.id] === undefined
        ? null
        : numericValue(machineCosts[machine.id], `costo máquina ${machine.id}`),
    };
    machines.push(row);
    machineById.set(row.id, row);
    requireArray(machine?.piezas, `piezas de máquina ${row.id}`).forEach((part) => {
      const partRow = {
        id: requiredText(part?.id, 'pieza.id'),
        maquina_id: row.id,
        sku: requiredText(part?.sku, 'pieza.sku'),
        nombre: requiredText(part?.nombre, 'pieza.nombre'),
        stock: numericValue(part?.stock ?? 0, `stock pieza ${part?.id}`, { integer: true }),
        stock_minimo: numericValue(part?.stockMinimo ?? 0, `stock mínimo pieza ${part?.id}`, { integer: true }),
        unidad: typeof part?.unidad === 'string' && part.unidad.trim() ? part.unidad.trim() : 'Piezas',
        tamano: ALLOWED_SIZES.has(part?.tamano) ? part.tamano : null,
        costo_unitario: partCosts[part?.id] === undefined
          ? null
          : numericValue(partCosts[part.id], `costo pieza ${part.id}`),
      };
      parts.push(partRow);
      partById.set(partRow.id, partRow);
      if (!partBySku.has(partRow.sku)) partBySku.set(partRow.sku, partRow);
    });
  });

  if (machines.length === 0) throw new Error('La base requiere al menos una máquina.');

  // El SKU debe ser único en todo el catálogo: los pedidos y las mermas lo
  // usan para identificar la pieza sin ambigüedad (ver domain/businessRules.js
  // recibirPedidoEnCatalogo). Se detecta aquí, antes de tocar SQLite, para dar
  // un mensaje claro en vez de que falle la restricción UNIQUE a mitad de la
  // transacción.
  const skuVistos = new Map();
  parts.forEach((part) => {
    const anterior = skuVistos.get(part.sku);
    if (anterior && anterior !== part.id) {
      throw new Error(
        `SKU duplicado en el catálogo: "${part.sku}" está asignado a las piezas ${anterior} y ${part.id}. `
        + 'Cada SKU debe pertenecer a una sola pieza.'
      );
    }
    skuVistos.set(part.sku, part.id);
  });

  const ensureMachine = (id, name, tag) => {
    if (machineById.has(id)) return machineById.get(id);
    const machineTag = (tag && !machines.some((machine) => machine.tag === tag))
      ? tag
      : `LEGACY-${machines.length + 1}`;
    const row = {
      id,
      planta_id: defaultPlantId,
      tag: machineTag,
      nombre: name || 'Máquina histórica',
      detalles: null,
      costo_hora_detenida: machineCosts[id] === undefined ? null : numericValue(machineCosts[id], `costo máquina ${id}`),
    };
    machines.push(row);
    machineById.set(id, row);
    return row;
  };

  const ensurePart = (id, sku, name, machineId) => {
    const existing = partById.get(id) || partBySku.get(sku);
    if (existing) return existing;
    const machine = ensureMachine(machineId || `legacy-machine-${machines.length + 1}`, null, null);
    const row = {
      id,
      maquina_id: machine.id,
      sku,
      nombre: name || sku,
      stock: 0,
      stock_minimo: 0,
      unidad: 'Piezas',
      tamano: null,
      costo_unitario: partCosts[id] === undefined ? null : numericValue(partCosts[id], `costo pieza ${id}`),
    };
    parts.push(row);
    partById.set(row.id, row);
    if (!partBySku.has(row.sku)) partBySku.set(row.sku, row);
    return row;
  };

  const mermas = [];
  const mermaData = state[STORAGE_KEYS.MERMAS];
  if (!mermaData || typeof mermaData !== 'object') throw new Error('Los registros de merma no tienen un formato válido.');
  MERMA_CATEGORIES.forEach((category) => {
    const details = requireArray(mermaData[category]?.detalle, `mermas.${category}.detalle`);
    details.forEach((item, index) => {
      const sku = typeof item?.sku === 'string' && item.sku.trim() ? item.sku.trim() : null;
      const sourcePiece = (item?.piezaId && partById.get(item.piezaId)) || (sku && partBySku.get(sku));
      const machine = ensureMachine(
        item?.maquinaId || sourcePiece?.maquina_id || machines[0].id,
        item?.maquina,
        item?.maquinaTag
      );
      const piece = sourcePiece || ensurePart(
        requiredText(item?.piezaId || `legacy-${category}-${item?.id || index}`, 'merma.piezaId'),
        sku || requiredText(item?.sku, 'merma.sku'),
        item?.nombre,
        machine.id
      );
      mermas.push({
        id: requiredText(item?.id, 'merma.id'),
        pieza_id: piece.id,
        categoria: category,
        cantidad: numericValue(item?.cantidad, `cantidad merma ${item?.id}`, { integer: true, minimum: 1 }),
        causa: requiredText(item?.causa, `causa merma ${item?.id}`),
        fecha: requiredText(item?.fecha, `fecha merma ${item?.id}`),
        registrado_por: typeof item?.registradoPor === 'string' && item.registradoPor.trim()
          ? item.registradoPor.trim()
          : 'Registro anterior',
        maquina_id: machine.id,
      });
    });
  });

  const mantenimientos = requireArray(state[STORAGE_KEYS.MANTENIMIENTOS], 'mantenimientos').map((item, index) => {
    const machine = ensureMachine(
      requiredText(item?.maquinaId, `mantenimiento ${index + 1}.maquinaId`),
      item?.maquina,
      item?.maquinaTag
    );
    const part = item?.piezaId ? partById.get(item.piezaId) : null;
    return {
      id: requiredText(item?.id || `legacy-mantenimiento-${index + 1}`, 'mantenimiento.id'),
      maquina_id: machine.id,
      pieza_id: part?.id || null,
      cantidad_reemplazada: numericValue(item?.cantidadReemplazada ?? 0, 'cantidad reemplazada', { integer: true }),
      horas_detenidas: numericValue(item?.horasDetenidas ?? 0, 'horas detenidas'),
      piezas_perdidas: numericValue(item?.piezasPerdidas ?? 0, 'piezas perdidas', { integer: true }),
      causa: typeof item?.causa === 'string' && item.causa.trim() ? item.causa.trim() : 'Mantenimiento anterior',
      fecha: requiredText(item?.fecha, 'mantenimiento.fecha'),
      registrado_por: typeof item?.registradoPor === 'string' && item.registradoPor.trim()
        ? item.registradoPor.trim()
        : 'Registro anterior',
    };
  });

  const pedidoData = requireArray(state[STORAGE_KEYS.PEDIDOS], 'pedidos');
  const pedidos = [];
  const pedidoItems = [];
  pedidoData.forEach((order) => {
    const id = requiredText(order?.id, 'pedido.id');
    const fechaCreacion = requiredText(
      firstOptionalText(
        [order?.fecha, order?.fechaCreacion, order?.fecha_creacion],
        `pedido ${id}.fecha`
      ),
      `pedido ${id}.fecha`
    );
    const fechaLlegada = firstOptionalText(
      [order?.fechaLlegada, order?.fecha_llegada],
      `pedido ${id}.fechaLlegada`
    ) || fechaCreacion;
    pedidos.push({
      id,
      planta_id: plantIds.has(order?.plantaId) ? order.plantaId : selectedPlantId,
      codigo: requiredText(order?.codigo, `pedido ${id}.codigo`),
      proveedor: requiredText(order?.proveedor, `pedido ${id}.proveedor`),
      tamano: ALLOWED_SIZES.has(order?.tamano) ? order.tamano : null,
      estado: normalizeOrderStatus(order?.estado),
      fecha_creacion: fechaCreacion,
      fecha_llegada: fechaLlegada,
      fecha_recepcion: order?.fechaRecepcion == null ? null : requiredText(order.fechaRecepcion, `pedido ${id}.fechaRecepcion`),
      fecha_cancelacion: order?.fechaCancelacion == null ? null : requiredText(order.fechaCancelacion, `pedido ${id}.fechaCancelacion`),
    });
    requireArray(order?.items, `artículos de pedido ${id}`).forEach((item, index) => {
      const sku = requiredText(item?.sku, `artículo de pedido ${id}.sku`);
      pedidoItems.push({
        id: `${id}-item-${index + 1}`,
        pedido_id: id,
        pieza_id: partBySku.get(sku)?.id || null,
        sku,
        nombre: requiredText(item?.nombre, `artículo de pedido ${id}.nombre`),
        cantidad: numericValue(item?.cantidad, `cantidad de pedido ${id}`, { integer: true, minimum: 1 }),
      });
    });
  });

  return {
    company,
    plants,
    machines,
    parts,
    mermas: mermas.map(({ maquina_id, ...row }) => row),
    mantenimientos,
    pedidos,
    pedidoItems,
  };
}

module.exports = { buildRelationalProjection };
