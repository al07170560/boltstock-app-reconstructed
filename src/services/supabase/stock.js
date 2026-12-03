import { supabase } from './client';

export async function guardarStockNube(piezaId, stock) {
  const { error } = await supabase
    .from('piezas')
    .update({ stock })
    .eq('id', piezaId);
  if (error) throw new Error('No se pudo guardar el stock en Supabase.');
}
