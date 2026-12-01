-- ============================================================================
-- BoltStock Industrial - Prueba 03: RLS, roles y aislamiento
-- ============================================================================
-- Estado: PREPARADO PENDIENTE DE EJECUCIÓN.
-- Requiere:
--   1. Migraciones 01 a 05 aplicadas.
--   2. Cuatro usuarios de prueba creados y sus perfiles cargados con
--      scripts/database/01_crear_usuarios_prueba.mjs y
--      scripts/database/02_perfiles_y_datos_prueba.sql.
--
-- Los usuarios esperados son:
--   dueno.demo      -> owner
--   gerente.demo    -> manager
--   trabajador.demo -> worker
--   trabajador2.demo-> worker
--
-- Todo se ejecuta como `postgres` (administrador) y luego se cambia a los
-- roles `anon` y `authenticated` con claims JWT simulados. Al final se hace
-- ROLLBACK: no se conservan cambios.
--
-- Uso sugerido:
--   psql "$DATABASE_URL" -f supabase/tests/03_rls_test.sql
-- También se puede pegar completo en el SQL Editor del panel de Supabase.
-- ============================================================================

-- Prueba 03: RLS, roles y aislamiento

begin;

-- Helpers de aserción (se eliminan con el ROLLBACK final).
create function public.test_assert_true(cond boolean, msg text)
returns void
language plpgsql
as $$
begin
  if cond is not true then
    raise exception 'FALLO: %', msg;
  end if;
end;
$$;

create function public.test_assert_throws(stmt text, msg text, expected_sqlstate text default null)
returns void
language plpgsql
as $$
declare
  estado text;
begin
  begin
    execute stmt;
  exception
    when others then
      estado := sqlstate;
  end;

  if estado is null then
    raise exception 'FALLO: % (la operación no fue rechazada)', msg;
  end if;

  if expected_sqlstate is not null and estado <> expected_sqlstate then
    raise exception 'FALLO: % (se esperaba SQLSTATE %, llegó %)',
      msg, expected_sqlstate, estado;
  end if;
end;
$$;

grant execute on function public.test_assert_true(boolean, text) to authenticated, anon;
grant execute on function public.test_assert_throws(text, text, text) to authenticated, anon;

-- ----------------------------------------------------------------------------
-- Prerrequisitos y captura de identificadores
-- ----------------------------------------------------------------------------
do $$
declare
  n integer;
begin
  select count(*) into n
    from public.perfiles
   where nombre_usuario in ('dueno.demo', 'gerente.demo', 'trabajador.demo', 'trabajador2.demo');

  if n <> 4 then
    raise exception 'FALTAN_USUARIOS_DE_PRUEBA: se esperaban 4 perfiles y hay %. Ejecuta scripts/database/02_perfiles_y_datos_prueba.sql', n;
  end if;

  if (select rol from public.perfiles where nombre_usuario = 'dueno.demo') <> 'owner' then
    raise exception 'FALLO: dueno.demo no tiene rol owner';
  end if;
  if (select rol from public.perfiles where nombre_usuario = 'gerente.demo') <> 'manager' then
    raise exception 'FALLO: gerente.demo no tiene rol manager';
  end if;
end;
$$;

select set_config('test.owner_id',
  (select id::text from public.perfiles where nombre_usuario = 'dueno.demo'), true);
select set_config('test.manager_id',
  (select id::text from public.perfiles where nombre_usuario = 'gerente.demo'), true);
select set_config('test.worker1_id',
  (select id::text from public.perfiles where nombre_usuario = 'trabajador.demo'), true);
select set_config('test.worker2_id',
  (select id::text from public.perfiles where nombre_usuario = 'trabajador2.demo'), true);

-- ----------------------------------------------------------------------------
-- 1. anon: sin acceso
-- ----------------------------------------------------------------------------
select set_config('request.jwt.claims', '{"role":"anon"}', true);
set local role anon;

select public.test_assert_throws(
  'select count(*) from public.empresa',
  'anon no debe poder leer empresa',
  '42501'
);
select public.test_assert_throws(
  'select count(*) from public.piezas',
  'anon no debe poder leer piezas',
  '42501'
);

reset role;

-- ----------------------------------------------------------------------------
-- 2. Trabajador: lectura operativa, sin costos ni administración
-- ----------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  json_build_object('sub', current_setting('test.worker1_id'), 'role', 'authenticated')::text,
  true
);
set local role authenticated;

select public.test_assert_true(
  (select count(*) from public.empresa) = 1,
  'trabajador debe ver la empresa'
);
select public.test_assert_true(
  (select count(*) from public.maquinas) = 3,
  'trabajador debe ver las 3 máquinas'
);
select public.test_assert_true(
  (select count(*) from public.costos_piezas) = 0,
  'trabajador no debe ver costos de piezas'
);
select public.test_assert_true(
  (select count(*) from public.costos_maquinas) = 0,
  'trabajador no debe ver costos de máquinas'
);
select public.test_assert_true(
  (select count(*) from public.perfiles) = 1,
  'trabajador solo debe ver su propio perfil'
);

-- Merma propia: permitida.
insert into public.mermas (pieza_id, categoria, cantidad, causa, fecha, registrado_por)
select id, 'rotas', 1, 'Prueba RLS', current_date, (select auth.uid())
  from public.piezas
 where sku = 'SKU-7742';

select public.test_assert_true(
  exists (
    select 1 from public.mermas
     where causa = 'Prueba RLS'
       and registrado_por = (select auth.uid())
  ),
  'trabajador debe poder registrar una merma propia'
);

-- Merma a nombre de otro: rechazada por WITH CHECK.
select public.test_assert_throws(
  'insert into public.mermas (pieza_id, categoria, cantidad, causa, fecha, registrado_por) '
  || 'select id, ''rotas'', 1, ''Intento'', current_date, current_setting(''test.owner_id'')::uuid '
  || 'from public.piezas where sku = ''SKU-7742''',
  'trabajador no debe registrar mermas a nombre de otro',
  '42501'
);

-- Stock: permitido. Catálogo: rechazado por trigger.
do $$
declare
  filas integer;
begin
  update public.piezas set stock = stock + 1 where sku = 'SKU-7742';
  get diagnostics filas = row_count;
  perform public.test_assert_true(filas = 1, 'trabajador debe poder ajustar el stock');
end;
$$;

select public.test_assert_throws(
  'update public.piezas set sku = ''SKU-HACK'' where sku = ''SKU-7742''',
  'trabajador no debe cambiar el SKU',
  '42501'
);

-- Perfil propio: nombre permitido, rol rechazado.
do $$
declare
  filas integer;
begin
  update public.perfiles set nombre = 'Trabajador Demo RLS' where id = (select auth.uid());
  get diagnostics filas = row_count;
  perform public.test_assert_true(filas = 1, 'trabajador debe poder cambiar su nombre');
end;
$$;

select public.test_assert_throws(
  'update public.perfiles set rol = ''owner'' where id = (select auth.uid())',
  'trabajador no debe autoascenderse a owner',
  '42501'
);

-- No puede crear plantas. No se exige un SQLSTATE específico: con el
-- catálogo de prueba en su máximo de 3 plantas, el trigger de límite
-- (23514) puede dispararse antes que la propia regla de permisos (42501).
-- Lo que importa es que la operación se rechace de cualquier forma.
select public.test_assert_throws(
  'insert into public.plantas (empresa_id, nombre, codigo, terminal) '
  || 'values ((select id from public.empresa limit 1), ''Planta worker'', ''PLT-W'', ''TERM-W'')',
  'trabajador no debe crear plantas'
);

-- Confirmar un pedido en proceso: permitido.
do $$
declare
  filas integer;
begin
  update public.pedidos set estado = 'Confirmado' where codigo = 'BS-2026-098';
  get diagnostics filas = row_count;
  perform public.test_assert_true(filas = 1, 'usuario autenticado debe poder confirmar un pedido');
end;
$$;

-- Reabrir un pedido confirmado: la política ya no lo permite (0 filas).
do $$
declare
  filas integer;
begin
  update public.pedidos set estado = 'En proceso' where codigo = 'BS-2026-098';
  get diagnostics filas = row_count;
  perform public.test_assert_true(filas = 0, 'un pedido confirmado no debe reabrirse');
end;
$$;

reset role;

-- ----------------------------------------------------------------------------
-- 3. Gerente: costos y trabajadores, sin dueño ni autoascenso
-- ----------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  json_build_object('sub', current_setting('test.manager_id'), 'role', 'authenticated')::text,
  true
);
set local role authenticated;

select public.test_assert_true(
  (select count(*) from public.costos_piezas) = 0,
  'el gerente empieza sin costos configurados'
);

insert into public.costos_piezas (pieza_id, costo_unitario)
select id, 125.50 from public.piezas where sku = 'SKU-7742';

select public.test_assert_true(
  (select count(*) from public.costos_piezas) = 1,
  'el gerente debe poder configurar costos'
);

select public.test_assert_true(
  (select count(*) from public.perfiles) = 3,
  'el gerente debe ver su perfil y los dos trabajadores'
);

select public.test_assert_true(
  (select count(*) from public.perfiles
    where id = current_setting('test.owner_id')::uuid) = 0,
  'el gerente no debe ver el perfil del dueño'
);

-- Editar el nombre de un trabajador: permitido.
do $$
declare
  filas integer;
begin
  update public.perfiles set nombre = 'Trabajador Demo Manager'
   where id = current_setting('test.worker1_id')::uuid;
  get diagnostics filas = row_count;
  perform public.test_assert_true(filas = 1, 'el gerente debe poder editar a un trabajador');
end;
$$;

-- Promover a owner: rechazado.
select public.test_assert_throws(
  'update public.perfiles set rol = ''owner'' '
  || 'where id = current_setting(''test.worker1_id'')::uuid',
  'el gerente no debe ascender a owner',
  '42501'
);

-- No puede crear una cuarta planta.
select public.test_assert_throws(
  'insert into public.plantas (empresa_id, nombre, codigo, terminal) '
  || 'select empresa_id, ''Cuarta'', ''PLT-04-RLS'', ''TERM-04-RLS'' from public.plantas limit 1',
  'no debe existir una cuarta planta',
  '23514'
);

reset role;

-- ----------------------------------------------------------------------------
-- 4. Dueño: lectura total y administración, sin borrar identidades
-- ----------------------------------------------------------------------------
select set_config(
  'request.jwt.claims',
  json_build_object('sub', current_setting('test.owner_id'), 'role', 'authenticated')::text,
  true
);
set local role authenticated;

select public.test_assert_true(
  (select count(*) from public.costos_piezas) = 1,
  'el dueño debe ver los costos'
);
select public.test_assert_true(
  (select count(*) from public.perfiles) = 4,
  'el dueño debe ver todos los perfiles'
);
do $$
declare
  filas integer;
begin
  update public.empresa set sector = sector;
  get diagnostics filas = row_count;
  perform public.test_assert_true(filas = 1, 'el dueño debe poder editar la empresa');
end;
$$;

select public.test_assert_throws(
  'update public.perfiles set rol = ''owner'' '
  || 'where id = current_setting(''test.worker1_id'')::uuid',
  'no debe existir más de un owner',
  '23514'
);

select public.test_assert_throws(
  'delete from public.perfiles where id = current_setting(''test.worker2_id'')::uuid',
  'el borrado directo de perfiles no está permitido',
  '42501'
);

reset role;

-- ----------------------------------------------------------------------------
-- 5. Perfil inactivo: conserva su fila pero pierde acceso operativo
-- ----------------------------------------------------------------------------
update public.perfiles
   set activo = false
 where nombre_usuario = 'trabajador2.demo';

select set_config(
  'request.jwt.claims',
  json_build_object('sub', current_setting('test.worker2_id'), 'role', 'authenticated')::text,
  true
);
set local role authenticated;

select public.test_assert_true(
  (select count(*) from public.empresa) = 0,
  'un perfil inactivo no debe ver la empresa'
);
select public.test_assert_true(
  (select count(*) from public.piezas) = 0,
  'un perfil inactivo no debe ver el inventario'
);
select public.test_assert_true(
  (select count(*) from public.perfiles) = 1,
  'un perfil inactivo solo conserva acceso a su propia fila'
);

reset role;

-- Prueba 03 completada; revirtiendo cambios...
rollback;
