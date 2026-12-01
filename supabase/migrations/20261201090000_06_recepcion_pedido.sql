-- ============================================================================
-- BoltStock Industrial - PostgreSQL / Supabase
-- Migración 06: confirmación de pedido como transacción atómica
-- ============================================================================
-- Estado: PREPARADO PENDIENTE DE EJECUCIÓN.
-- No ejecutar hasta recibir la aprobación del profesor.
--
-- Hasta la migración 05, confirmar un pedido y sumar el stock recibido eran
-- dos operaciones separadas que la app debía coordinar por su cuenta (ver
-- docs/database/04_integridad_referencial.md, sección 9: "la transacción de
-- la app es trabajo posterior"). Esta migración cierra ese pendiente con una
-- función SECURITY DEFINER que hace las dos cosas en una sola transacción.
--
-- Equivalente SQLite ya implementado en el código de la app:
--   src/domain/businessRules.js -> recibirPedidoEnCatalogo()
--   src/context/AppContext.js -> recibirPedido()
--
-- Diferencia deliberada frente a SQLite: en SQLite, si la línea del pedido
-- llegó con un SKU libre que nunca se catalogó (ver CP-MER-04), la app da de
-- alta la pieza automáticamente para no perder las unidades recibidas. Aquí
-- NO se hace eso: crear una pieza nueva es una operación de catálogo
-- reservada a dueño/gerente (fn_es_gestor(), ver migración 04), y esta
-- función la ejecuta cualquier usuario activo. Permitir que cree piezas de
-- forma implícita equivaldría a darle ese privilegio por la puerta trasera.
-- En Postgres, una línea sin pieza vinculada bloquea la confirmación con un
-- mensaje claro hasta que dueño/gerente la vincule o catalogue manualmente.
-- Así, la fuente de verdad de "qué pasa con un SKU libre" es: SQLite local
-- resuelve sola para no perder el dato; Supabase remoto exige intervención
-- humana antes de tocar inventario.
-- ============================================================================

create or replace function public.fn_confirmar_pedido(p_pedido_id uuid)
returns public.pedidos
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pedido public.pedidos%rowtype;
  v_item record;
  v_pieza_id uuid;
  v_lineas_sin_vincular text;
begin
  if not public.fn_usuario_activo() then
    raise exception 'Tu cuenta no está activa para confirmar pedidos.'
      using errcode = '42501';
  end if;

  -- Bloquea la fila para que dos confirmaciones simultáneas del mismo pedido
  -- no apliquen el stock dos veces.
  select * into v_pedido
    from public.pedidos
   where id = p_pedido_id
   for update;

  if not found then
    raise exception 'No se encontró el pedido indicado.'
      using errcode = 'P0002';
  end if;

  -- Idempotente: si ya se confirmó o canceló antes, no se reaplica el
  -- movimiento. Reintentar esta función sobre el mismo pedido es seguro.
  if v_pedido.estado <> 'En proceso' then
    return v_pedido;
  end if;

  -- Antes de mover cualquier stock, todas las líneas deben tener una pieza
  -- inequívoca: por id o, si falta, por SKU (único en todo el catálogo).
  select string_agg(format('%s (SKU %s)', pi.id, pi.sku), ', ')
    into v_lineas_sin_vincular
    from public.pedido_items pi
   where pi.pedido_id = p_pedido_id
     and pi.pieza_id is null
     and not exists (
       select 1 from public.piezas p where p.sku = pi.sku
     );

  if v_lineas_sin_vincular is not null then
    raise exception
      'No se puede confirmar: hay líneas sin una pieza catalogada e inequívoca (%). '
      'Un dueño o gerente debe vincularlas o dar de alta la pieza antes de confirmar.',
      v_lineas_sin_vincular
      using errcode = '23514';
  end if;

  for v_item in
    select pi.id, pi.cantidad, pi.pieza_id, pi.sku
      from public.pedido_items pi
     where pi.pedido_id = p_pedido_id
  loop
    v_pieza_id := coalesce(
      v_item.pieza_id,
      (select p.id from public.piezas p where p.sku = v_item.sku)
    );

    update public.piezas
       set stock = stock + v_item.cantidad
     where id = v_pieza_id;

    -- Deja la línea vinculada por id para que una futura reconsulta no
    -- vuelva a depender de resolver por SKU.
    if v_item.pieza_id is null then
      update public.pedido_items set pieza_id = v_pieza_id where id = v_item.id;
    end if;
  end loop;

  -- El trigger fn_validar_transicion_pedido (migración 03) completa
  -- fecha_recepcion y valida que la transición sea válida.
  update public.pedidos
     set estado = 'Confirmado'
   where id = p_pedido_id
  returning * into v_pedido;

  return v_pedido;
end;
$$;

comment on function public.fn_confirmar_pedido(uuid) is
  'Confirma un pedido y suma el stock recibido en una sola transacción. Idempotente ante reintentos; exige que cada línea tenga una pieza catalogada antes de tocar inventario.';

-- Cualquier usuario activo puede confirmar pedidos, igual que ya permite
-- pedidos_update_en_proceso (migración 04); la función revalida el permiso
-- con fn_usuario_activo() por si se invoca fuera de ese flujo.
grant execute on function public.fn_confirmar_pedido(uuid) to authenticated;
