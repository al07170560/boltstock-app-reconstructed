import { supabase } from './client';

// Devuelve null (no cadena vacia) cuando la fecha no existe: la proyeccion a
// SQLite distingue "sin fecha" (null) de "fecha invalida" y rechaza la segunda.
function isoADMY(iso) {
  if (!iso) return null;
  const [anio, mes, dia] = String(iso).slice(0, 10).split('-');
  if (!anio || !mes || !dia) return null;
  return `${dia}/${mes}/${anio}`;
}

function dmyAIso(dmy) {
  if (typeof dmy !== 'string') return null;
  const partes = dmy.trim().split('/');
  if (partes.length !== 3) return null;
  const [dia, mes, anio] = partes;
  if (!/^\d{1,2}$/.test(dia) || !/^\d{1,2}$/.test(mes) || !/^\d{4}$/.test(anio)) return null;
  return `${anio}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}`;
}

function indicePiezas(maquinas) {
  const mapa = new Map();
  (maquinas ?? []).forEach((maquina) => {
    (maquina.piezas ?? []).forEach((pieza) => {
      mapa.set(pieza.id, { pieza, maquina });
    });
  });
  return mapa;
}

async function nombresDePerfiles() {
  const { data, error } = await supabase.from('perfiles').select('id, nombre');
  if (error) return new Map();
  return new Map((data ?? []).map((perfil) => [perfil.id, perfil.nombre]));
}

// --- PEDIDOS ---

export async function cargarPedidosNube() {
  const { data, error } = await supabase
    .from('pedidos')
    .select('id, codigo, proveedor, tamano, estado, fecha_creacion, fecha_llegada, fecha_recepcion, fecha_cancelacion, pedido_items (pieza_id, sku, nombre, cantidad)')
    .order('fecha_creacion', { ascending: false });
  if (error) throw new Error('No se pudieron leer los pedidos desde Supabase.');

  return (data ?? []).map((pedido) => ({
    id: pedido.id,
    codigo: pedido.codigo,
    fecha: isoADMY(pedido.fecha_creacion),
    fechaLlegada: isoADMY(pedido.fecha_llegada),
    fechaRecepcion: isoADMY(pedido.fecha_recepcion),
    fechaCancelacion: isoADMY(pedido.fecha_cancelacion),
    estado: pedido.estado,
    proveedor: pedido.proveedor,
    tamano: pedido.tamano,
    items: (pedido.pedido_items ?? []).map((item) => ({
      piezaId: item.pieza_id,
      sku: item.sku,
      nombre: item.nombre,
      cantidad: item.cantidad,
      tamano: pedido.tamano,
    })),
  }));
}

export async function crearPedidoNube({ plantaId, codigo, proveedor, tamano, fechaLlegada, items }) {
  const llegada = dmyAIso(fechaLlegada);
  if (!plantaId || !codigo || !proveedor || !llegada) {
    throw new Error('Faltan datos para crear el pedido en Supabase.');
  }
  const { data, error } = await supabase
    .from('pedidos')
    .insert({
      planta_id: plantaId,
      codigo,
      proveedor,
      tamano,
      estado: 'En proceso',
      fecha_llegada: llegada,
    })
    .select('id')
    .single();
  if (error) throw new Error('No se pudo crear el pedido en Supabase.');

  const lineas = (items ?? []).map((item) => ({
    pedido_id: data.id,
    pieza_id: item.piezaId ?? null,
    sku: item.sku,
    nombre: item.nombre,
    cantidad: item.cantidad,
  }));
  if (lineas.length > 0) {
    const { error: errorItems } = await supabase.from('pedido_items').insert(lineas);
    if (errorItems) {
      await supabase.from('pedidos').delete().eq('id', data.id);
      throw new Error('No se pudieron guardar los ítems del pedido.');
    }
  }
  return data.id;
}

export async function confirmarPedidoNube(pedidoId) {
  const { data, error } = await supabase.rpc('fn_confirmar_pedido', { p_pedido_id: pedidoId });
  if (error) throw new Error(error.message || 'No se pudo confirmar el pedido.');
  return data;
}

export async function cancelarPedidoNube(pedidoId) {
  const { error } = await supabase
    .from('pedidos')
    .update({ estado: 'Cancelado' })
    .eq('id', pedidoId)
    .in('estado', ['En proceso', 'En Tránsito']);
  if (error) throw new Error('No se pudo cancelar el pedido.');
}

// --- MERMAS ---

function estructuraMermas() {
  return {
    rotas: {
      titulo: 'Piezas que llegaron rotas o dañadas',
      descripcion: 'Piezas recibidas con daño físico, roturas o fracturas',
      detalle: [],
    },
    fueraDeMedida: {
      titulo: 'Medidas incorrectas o fuera de tolerancia',
      descripcion: 'No cumplen especificaciones técnicas de fábrica',
      detalle: [],
    },
    incompletas: {
      titulo: 'Faltantes o paquetes incompletos',
      descripcion: 'Inconsistencia en empaque o piezas de proveedor',
      detalle: [],
    },
  };
}

export async function cargarMermasNube(maquinas) {
  const [consulta, nombres] = await Promise.all([
    supabase
      .from('mermas')
      .select('id, pieza_id, categoria, cantidad, causa, fecha, registrado_por')
      .order('fecha', { ascending: false }),
    nombresDePerfiles(),
  ]);
  const { data, error } = consulta;
  if (error) throw new Error('No se pudieron leer las mermas desde Supabase.');

  const piezas = indicePiezas(maquinas);
  const resultado = estructuraMermas();
  (data ?? []).forEach((merma) => {
    const categoria = resultado[merma.categoria];
    const referencia = piezas.get(merma.pieza_id);
    if (!categoria || !referencia) return;
    categoria.detalle.push({
      id: merma.id,
      maquinaId: referencia.maquina.id,
      piezaId: referencia.pieza.id,
      sku: referencia.pieza.sku,
      nombre: referencia.pieza.nombre,
      unidad: referencia.pieza.unidad || 'unid.',
      cantidad: merma.cantidad,
      causa: merma.causa,
      fecha: merma.fecha,
      maquina: referencia.maquina.nombre,
      maquinaTag: referencia.maquina.tag,
      registradoPor: nombres.get(merma.registrado_por) ?? 'Usuario',
    });
  });
  return resultado;
}

export async function registrarMermaNube({ piezaId, categoria, cantidad, causa, registradoPor }) {
  const { error } = await supabase.from('mermas').insert({
    pieza_id: piezaId,
    categoria,
    cantidad,
    causa,
    registrado_por: registradoPor,
  });
  if (error) throw new Error('No se pudo registrar la merma en Supabase.');
}

// --- MANTENIMIENTOS ---

export async function cargarMantenimientosNube(maquinas) {
  const [consulta, nombres] = await Promise.all([
    supabase
      .from('mantenimientos')
      .select('id, maquina_id, pieza_id, cantidad_reemplazada, horas_detenidas, piezas_perdidas, causa, fecha, registrado_por')
      .order('fecha', { ascending: false }),
    nombresDePerfiles(),
  ]);
  const { data, error } = consulta;
  if (error) throw new Error('No se pudieron leer los mantenimientos desde Supabase.');

  const piezas = indicePiezas(maquinas);
  return (data ?? []).map((registro) => {
    const referencia = registro.pieza_id ? piezas.get(registro.pieza_id) : null;
    const maquina = (maquinas ?? []).find((item) => item.id === registro.maquina_id)
      ?? referencia?.maquina
      ?? null;
    return {
      id: registro.id,
      maquinaId: registro.maquina_id,
      maquina: maquina?.nombre ?? '',
      maquinaTag: maquina?.tag ?? '',
      piezaId: registro.pieza_id,
      pieza: referencia?.pieza.nombre ?? null,
      sku: referencia?.pieza.sku ?? null,
      cantidadReemplazada: registro.cantidad_reemplazada,
      horasDetenidas: Number(registro.horas_detenidas),
      piezasPerdidas: registro.piezas_perdidas,
      causa: registro.causa,
      fecha: registro.fecha,
      registradoPor: nombres.get(registro.registrado_por) ?? 'Usuario',
    };
  });
}

export async function registrarMantenimientoNube({
  maquinaId, piezaId, cantidadReemplazada, horasDetenidas, piezasPerdidas, causa, registradoPor,
}) {
  const { error } = await supabase.from('mantenimientos').insert({
    maquina_id: maquinaId,
    pieza_id: piezaId ?? null,
    cantidad_reemplazada: cantidadReemplazada,
    horas_detenidas: horasDetenidas,
    piezas_perdidas: piezasPerdidas,
    causa,
    registrado_por: registradoPor,
  });
  if (error) throw new Error('No se pudo registrar el mantenimiento en Supabase.');
}
