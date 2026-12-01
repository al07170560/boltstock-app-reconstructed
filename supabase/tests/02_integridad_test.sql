-- ============================================================================
-- BoltStock Industrial - Prueba 02: integridad, restricciones y cascadas
-- ============================================================================
-- Estado: PREPARADO PENDIENTE DE EJECUCIÓN.
-- Todo ocurre dentro de una transacción que termina en ROLLBACK: no deja datos.
-- Ejecutar después de las migraciones 01 a 05.
--
-- Uso sugerido:
--   psql "$DATABASE_URL" -f supabase/tests/02_integridad_test.sql
-- También se puede pegar completo en el SQL Editor del panel de Supabase.
-- ============================================================================

-- Prueba 02: integridad, restricciones y acciones referenciales

begin;

do $$
declare
  v_planta uuid;
  v_maquina uuid;
  v_pieza uuid;
  v_perfil uuid;
  v_pedido uuid := '77777777-7777-4777-8777-777777777701';
  v_item   uuid := '88888888-8888-4888-8888-888888888801';
begin
  -- 1. Empresa única -------------------------------------------------------
  begin
    insert into public.empresa (id, nombre, sector)
    values ('99999999-9999-4999-8999-999999999901', 'Otra empresa', 'Prueba');
    raise exception 'FALLO: se permitió una segunda empresa';
  exception
    when unique_violation then null;
  end;

  -- 2. SKU duplicado -------------------------------------------------------
  select id, maquina_id into v_pieza, v_maquina
    from public.piezas where sku = 'SKU-7742';

  begin
    insert into public.piezas (maquina_id, sku, nombre, stock, stock_minimo)
    values (v_maquina, 'SKU-7742', 'Duplicada', 0, 0);
    raise exception 'FALLO: se permitió un SKU duplicado';
  exception
    when unique_violation then null;
  end;

  -- 3. Stock negativo ------------------------------------------------------
  begin
    insert into public.piezas (maquina_id, sku, nombre, stock, stock_minimo)
    values (v_maquina, 'SKU-TEST-NEG', 'Stock negativo', -1, 0);
    raise exception 'FALLO: se permitió stock negativo';
  exception
    when check_violation then null;
  end;

  -- 4. FK inexistente ------------------------------------------------------
  begin
    insert into public.piezas (maquina_id, sku, nombre, stock, stock_minimo)
    values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'SKU-TEST-FK', 'Sin máquina', 0, 0);
    raise exception 'FALLO: se permitió una pieza sin máquina válida';
  exception
    when foreign_key_violation then null;
  end;

  -- 5. RESTRICT: no borrar una máquina con piezas -------------------------
  begin
    delete from public.maquinas where id = v_maquina;
    raise exception 'FALLO: se borró una máquina con piezas';
  exception
    when foreign_key_violation then null;
  end;

  -- 6. CASCADE: borrar un pedido elimina sus líneas ------------------------
  select id into v_planta from public.plantas order by codigo limit 1;

  insert into public.pedidos (
    id, planta_id, codigo, proveedor, estado, fecha_creacion, fecha_llegada
  ) values (
    v_pedido, v_planta, 'TEST-CASCADE-01', 'Proveedor de prueba', 'En proceso',
    current_date, current_date + 3
  );

  insert into public.pedido_items (id, pedido_id, pieza_id, sku, nombre, cantidad)
  values (v_item, v_pedido, null, 'SKU-TEST', 'Línea de prueba', 1);

  delete from public.pedidos where id = v_pedido;

  if exists (select 1 from public.pedido_items where id = v_item) then
    raise exception 'FALLO: la línea no se eliminó en cascada';
  end if;

  -- 7. Límite de 3 plantas -------------------------------------------------
  begin
    insert into public.plantas (empresa_id, nombre, codigo, terminal)
    select empresa_id, 'Cuarta planta', 'PLT-04-TEST', 'TERM-04-TEST'
      from public.plantas order by codigo limit 1;
    raise exception 'FALLO: se permitió una cuarta planta';
  exception
    when check_violation then null;
  end;

  -- 8. Un pedido confirmado no puede reabrirse -----------------------------
  begin
    update public.pedidos set estado = 'En proceso' where codigo = 'BS-2026-089';
    raise exception 'FALLO: se reabrió un pedido confirmado';
  exception
    when check_violation then null;
  end;

  -- 8b. Un pedido confirmado debe tener fecha de recepción ------------------
  begin
    insert into public.pedidos (
      planta_id, codigo, proveedor, estado, fecha_creacion, fecha_llegada
    ) values (
      v_planta, 'TEST-FECHAS-01', 'Proveedor de prueba', 'Confirmado',
      current_date, current_date + 1
    );
    raise exception 'FALLO: se permitió un pedido confirmado sin fecha de recepción';
  exception
    when check_violation then null;
  end;

  -- 9. Requiere un perfil real para las siguientes pruebas ----------------
  select id into v_perfil from public.perfiles order by creado_en limit 1;

  if v_perfil is null then
    raise notice 'AVISO: no hay perfiles; se omiten pruebas 9 y 10. Ejecuta los datos de prueba.';
    return;
  end if;

  -- 9. Mantenimiento: la pieza debe pertenecer a la máquina ----------------
  select id into v_maquina
    from public.maquinas where tag = 'CNC-LSR-KUR';

  begin
    insert into public.mantenimientos (
      maquina_id, pieza_id, cantidad_reemplazada, horas_detenidas,
      piezas_perdidas, causa, registrado_por
    ) values (
      v_maquina, v_pieza, 1, 1, 0, 'Prueba de coherencia', v_perfil
    );
    raise exception 'FALLO: se permitió una pieza de otra máquina';
  exception
    when check_violation then null;
  end;

  -- 10. RESTRICT: no borrar una pieza con mermas ---------------------------
  insert into public.mermas (
    pieza_id, categoria, cantidad, causa, fecha, registrado_por
  ) values (
    v_pieza, 'rotas', 1, 'Prueba de restricción', current_date, v_perfil
  );

  begin
    delete from public.piezas where id = v_pieza;
    raise exception 'FALLO: se borró una pieza con historial de merma';
  exception
    when foreign_key_violation then null;
  end;

  -- 11. fn_confirmar_pedido: aplica stock y confirma en una sola transacción
  declare
    v_pedido_bs98 uuid := '55555555-5555-4555-8555-555555555501';
    v_pieza_7742 uuid := '44444444-4444-4444-8444-444444444401';
    v_pieza_7743 uuid := '44444444-4444-4444-8444-444444444402';
    v_stock_antes_7742 integer;
    v_stock_antes_7743 integer;
    v_resultado public.pedidos;
  begin
    select stock into v_stock_antes_7742 from public.piezas where id = v_pieza_7742;
    select stock into v_stock_antes_7743 from public.piezas where id = v_pieza_7743;

    select public.fn_confirmar_pedido(v_pedido_bs98) into v_resultado;

    if v_resultado.estado <> 'Confirmado' or v_resultado.fecha_recepcion is null then
      raise exception 'FALLO: fn_confirmar_pedido no dejó el pedido confirmado con fecha de recepción';
    end if;
    if (select stock from public.piezas where id = v_pieza_7742) <> v_stock_antes_7742 + 12 then
      raise exception 'FALLO: fn_confirmar_pedido no sumó el stock de SKU-7742';
    end if;
    if (select stock from public.piezas where id = v_pieza_7743) <> v_stock_antes_7743 + 10 then
      raise exception 'FALLO: fn_confirmar_pedido no sumó el stock de SKU-7743';
    end if;

    -- Reintento sobre el mismo pedido: idempotente, no vuelve a sumar stock.
    perform public.fn_confirmar_pedido(v_pedido_bs98);
    if (select stock from public.piezas where id = v_pieza_7742) <> v_stock_antes_7742 + 12 then
      raise exception 'FALLO: confirmar dos veces el mismo pedido duplicó el stock';
    end if;
  end;

  -- 12. fn_confirmar_pedido rechaza líneas sin pieza vinculada e inequívoca
  declare
    v_pedido_sin_vincular uuid;
  begin
    insert into public.pedidos (
      planta_id, codigo, proveedor, estado, fecha_creacion, fecha_llegada
    ) values (
      v_planta, 'TEST-SIN-VINCULO-01', 'Proveedor de prueba', 'En proceso',
      current_date, current_date + 3
    ) returning id into v_pedido_sin_vincular;

    insert into public.pedido_items (pedido_id, pieza_id, sku, nombre, cantidad)
    values (v_pedido_sin_vincular, null, 'SKU-LIBRE-NO-EXISTE', 'Pieza sin catalogar', 1);

    begin
      perform public.fn_confirmar_pedido(v_pedido_sin_vincular);
      raise exception 'FALLO: se confirmó un pedido con una línea sin pieza vinculada';
    exception
      when check_violation then null;
    end;
  end;

  raise notice 'OK: restricciones, integridad referencial, cascadas y fn_confirmar_pedido verificadas.';
end;
$$;

-- Prueba 02 completada; revirtiendo cambios...
rollback;
