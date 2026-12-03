import { supabase } from './client';

function tomar(resultado, mensaje) {
  if (resultado.error) throw new Error(mensaje);
  return resultado.data ?? [];
}

// Lee el catálogo operativo desde Supabase y lo convierte a la forma que usan
// las pantallas de la app (mismas claves que initialData.js).
export async function cargarCatalogoNube() {
  const [empresaRes, plantasRes, maquinasRes, piezasRes, costosPiezasRes, costosMaquinasRes] = await Promise.all([
    supabase.from('empresa').select('id, nombre, sector').order('creado_en').limit(1).maybeSingle(),
    supabase.from('plantas').select('id, nombre, codigo, terminal, activa').order('codigo'),
    supabase.from('maquinas').select('id, planta_id, tag, nombre, detalles').order('tag'),
    supabase.from('piezas').select('id, maquina_id, sku, nombre, stock, stock_minimo, unidad, tamano').order('sku'),
    supabase.from('costos_piezas').select('pieza_id, costo_unitario'),
    supabase.from('costos_maquinas').select('maquina_id, costo_hora_detenida'),
  ]);

  if (empresaRes.error) throw new Error('No se pudo leer la empresa desde Supabase.');
  if (!empresaRes.data) throw new Error('Supabase no tiene datos de empresa.');

  const plantas = tomar(plantasRes, 'No se pudieron leer las plantas.')
    .filter((planta) => planta.activa !== false)
    .map((planta) => ({
      id: planta.id,
      nombre: planta.nombre,
      codigo: planta.codigo,
      terminal: planta.terminal,
    }));

  const maquinas = tomar(maquinasRes, 'No se pudieron leer las máquinas.')
    .map((maquina) => ({
      id: maquina.id,
      plantaId: maquina.planta_id,
      tag: maquina.tag,
      nombre: maquina.nombre,
      detalles: maquina.detalles ?? '',
      piezas: [],
    }));

  const porId = new Map(maquinas.map((maquina) => [maquina.id, maquina]));
  tomar(piezasRes, 'No se pudieron leer las piezas.').forEach((pieza) => {
    const maquina = porId.get(pieza.maquina_id);
    if (!maquina) return;
    maquina.piezas.push({
      id: pieza.id,
      nombre: pieza.nombre,
      sku: pieza.sku,
      stock: Number(pieza.stock) || 0,
      stockMinimo: Number(pieza.stock_minimo) || 0,
      unidad: pieza.unidad ?? '',
      tamano: pieza.tamano ?? null,
    });
  });

  // Para trabajadores, RLS devuelve 0 filas en costos. No es un error.
  const costosPiezas = {};
  tomar(costosPiezasRes, 'No se pudieron leer los costos de piezas.').forEach((costo) => {
    costosPiezas[costo.pieza_id] = Number(costo.costo_unitario);
  });

  const costosMaquinas = {};
  tomar(costosMaquinasRes, 'No se pudieron leer los costos de máquinas.').forEach((costo) => {
    costosMaquinas[costo.maquina_id] = Number(costo.costo_hora_detenida);
  });

  return {
    empresa: {
      id: empresaRes.data.id,
      nombre: empresaRes.data.nombre,
      sector: empresaRes.data.sector,
    },
    plantas,
    maquinas,
    costosPiezas,
    costosMaquinas,
  };
}

// --- ESCRITURAS DEL CATÁLOGO ---

export async function guardarEmpresaNube({ nombre, sector }) {
  const { error } = await supabase
    .from('empresa')
    .update({ nombre, sector })
    .not('id', 'is', null);
  if (error) throw new Error('No se pudo guardar la empresa en Supabase.');
}

export async function crearPlantaNube({ empresaId, nombre, codigo, terminal }) {
  const { data, error } = await supabase
    .from('plantas')
    .insert({ empresa_id: empresaId, nombre, codigo, terminal })
    .select('id, nombre, codigo, terminal')
    .single();
  if (error) throw new Error('No se pudo crear la planta en Supabase.');
  return data;
}

export async function editarPlantaNube(id, { nombre, codigo, terminal }) {
  const { error } = await supabase
    .from('plantas')
    .update({ nombre, codigo, terminal })
    .eq('id', id);
  if (error) throw new Error('No se pudo actualizar la planta en Supabase.');
}

export async function borrarPlantaNube(id) {
  const { error } = await supabase.from('plantas').delete().eq('id', id);
  if (error) throw new Error('No se pudo eliminar la planta en Supabase.');
}

export async function actualizarTamanoPiezaNube(piezaId, tamano) {
  const { error } = await supabase
    .from('piezas')
    .update({ tamano })
    .eq('id', piezaId);
  if (error) throw new Error('No se pudo clasificar la pieza en Supabase.');
}

export async function guardarCostoPiezaNube(piezaId, costo) {
  if (costo === null) {
    const { error } = await supabase.from('costos_piezas').delete().eq('pieza_id', piezaId);
    if (error) throw new Error('No se pudo quitar el costo de la pieza en Supabase.');
    return;
  }
  const { error } = await supabase
    .from('costos_piezas')
    .upsert({ pieza_id: piezaId, costo_unitario: costo }, { onConflict: 'pieza_id' });
  if (error) throw new Error('No se pudo guardar el costo de la pieza en Supabase.');
}

export async function guardarCostoMaquinaNube(maquinaId, costo) {
  if (costo === null) {
    const { error } = await supabase.from('costos_maquinas').delete().eq('maquina_id', maquinaId);
    if (error) throw new Error('No se pudo quitar el costo de la máquina en Supabase.');
    return;
  }
  const { error } = await supabase
    .from('costos_maquinas')
    .upsert({ maquina_id: maquinaId, costo_hora_detenida: costo }, { onConflict: 'maquina_id' });
  if (error) throw new Error('No se pudo guardar el costo de la máquina en Supabase.');
}
