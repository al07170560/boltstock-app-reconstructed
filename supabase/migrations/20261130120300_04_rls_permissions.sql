-- ============================================================================
-- BoltStock Industrial - PostgreSQL / Supabase
-- Migración 04: Row Level Security y privilegios
-- ============================================================================
-- Estado: PREPARADO PENDIENTE DE EJECUCIÓN.
-- No ejecutar hasta recibir la aprobación del profesor.
--
-- Principio de mínimo privilegio:
--   * anon: sin acceso a ninguna tabla de la aplicación.
--   * authenticated: solo las operaciones que el MVP necesita, filtradas por RLS.
--   * service_role: uso administrativo exclusivo (scripts), nunca en la app.
--
-- `fn_usuario_activo()` exige perfil activo, por lo que desactivar un perfil
-- revoca el acceso sin borrar su historial.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Habilitar RLS en todas las tablas expuestas
-- ----------------------------------------------------------------------------
alter table public.empresa          enable row level security;
alter table public.plantas          enable row level security;
alter table public.perfiles         enable row level security;
alter table public.maquinas         enable row level security;
alter table public.piezas           enable row level security;
alter table public.costos_piezas    enable row level security;
alter table public.costos_maquinas  enable row level security;
alter table public.mermas           enable row level security;
alter table public.mantenimientos   enable row level security;
alter table public.pedidos          enable row level security;
alter table public.pedido_items     enable row level security;

-- ----------------------------------------------------------------------------
-- 2. Políticas: empresa
-- Lectura para cualquier usuario activo; edición solo dueño/gerente.
-- INSERT/DELETE no se otorgan: la empresa se crea en la migración 05.
-- ----------------------------------------------------------------------------
drop policy if exists empresa_select_authenticated on public.empresa;
create policy empresa_select_authenticated
  on public.empresa for select to authenticated
  using ((select public.fn_usuario_activo()));

drop policy if exists empresa_update_gestor on public.empresa;
create policy empresa_update_gestor
  on public.empresa for update to authenticated
  using ((select public.fn_es_gestor()))
  with check ((select public.fn_es_gestor()));

-- ----------------------------------------------------------------------------
-- 3. Políticas: plantas
-- ----------------------------------------------------------------------------
drop policy if exists plantas_select_authenticated on public.plantas;
create policy plantas_select_authenticated
  on public.plantas for select to authenticated
  using ((select public.fn_usuario_activo()));

drop policy if exists plantas_insert_gestor on public.plantas;
create policy plantas_insert_gestor
  on public.plantas for insert to authenticated
  with check ((select public.fn_es_gestor()));

drop policy if exists plantas_update_gestor on public.plantas;
create policy plantas_update_gestor
  on public.plantas for update to authenticated
  using ((select public.fn_es_gestor()))
  with check ((select public.fn_es_gestor()));

drop policy if exists plantas_delete_gestor on public.plantas;
create policy plantas_delete_gestor
  on public.plantas for delete to authenticated
  using ((select public.fn_es_gestor()));

-- ----------------------------------------------------------------------------
-- 4. Políticas: perfiles
-- Un usuario ve/edita su fila; el dueño ve todo; el gerente ve trabajadores.
-- INSERT y DELETE no se otorgan: las cuentas se crean/eliminan con la Admin API
-- de Supabase Auth (ver scripts/database/). Así no quedan identidades huérfanas.
-- ----------------------------------------------------------------------------
drop policy if exists perfiles_select_permitido on public.perfiles;
create policy perfiles_select_permitido
  on public.perfiles for select to authenticated
  using (
    id = (select auth.uid())
    or (
      (select public.fn_usuario_activo())
      and (
        (select public.fn_es_dueno())
        or ((select public.fn_rol_actual()) = 'manager' and rol = 'worker')
      )
    )
  );

drop policy if exists perfiles_update_permitido on public.perfiles;
create policy perfiles_update_permitido
  on public.perfiles for update to authenticated
  using (
    id = (select auth.uid())
    or (select public.fn_es_dueno())
    or ((select public.fn_rol_actual()) = 'manager' and rol = 'worker')
  )
  with check (
    id = (select auth.uid())
    or (select public.fn_es_dueno())
    or ((select public.fn_rol_actual()) = 'manager' and rol = 'worker')
  );

-- ----------------------------------------------------------------------------
-- 5. Políticas: maquinas
-- ----------------------------------------------------------------------------
drop policy if exists maquinas_select_authenticated on public.maquinas;
create policy maquinas_select_authenticated
  on public.maquinas for select to authenticated
  using ((select public.fn_usuario_activo()));

drop policy if exists maquinas_insert_gestor on public.maquinas;
create policy maquinas_insert_gestor
  on public.maquinas for insert to authenticated
  with check ((select public.fn_es_gestor()));

drop policy if exists maquinas_update_gestor on public.maquinas;
create policy maquinas_update_gestor
  on public.maquinas for update to authenticated
  using ((select public.fn_es_gestor()))
  with check ((select public.fn_es_gestor()));

drop policy if exists maquinas_delete_gestor on public.maquinas;
create policy maquinas_delete_gestor
  on public.maquinas for delete to authenticated
  using ((select public.fn_es_gestor()));

-- ----------------------------------------------------------------------------
-- 6. Políticas: piezas
-- Todos los usuarios activos leen. Dueño/gerente administran el catálogo.
-- El UPDATE de stock queda abierto a authenticated; el trigger 03 impide que
-- un trabajador cambie otros campos.
-- ----------------------------------------------------------------------------
drop policy if exists piezas_select_authenticated on public.piezas;
create policy piezas_select_authenticated
  on public.piezas for select to authenticated
  using ((select public.fn_usuario_activo()));

drop policy if exists piezas_insert_gestor on public.piezas;
create policy piezas_insert_gestor
  on public.piezas for insert to authenticated
  with check ((select public.fn_es_gestor()));

drop policy if exists piezas_update_authenticated on public.piezas;
create policy piezas_update_authenticated
  on public.piezas for update to authenticated
  using ((select public.fn_usuario_activo()))
  with check ((select public.fn_usuario_activo()));

drop policy if exists piezas_delete_gestor on public.piezas;
create policy piezas_delete_gestor
  on public.piezas for delete to authenticated
  using ((select public.fn_es_gestor()));

-- ----------------------------------------------------------------------------
-- 7. Políticas: costos (solo dueño/gerente activo)
-- ----------------------------------------------------------------------------
drop policy if exists costos_piezas_gestor on public.costos_piezas;
create policy costos_piezas_gestor
  on public.costos_piezas for all to authenticated
  using ((select public.fn_es_gestor()))
  with check ((select public.fn_es_gestor()));

drop policy if exists costos_maquinas_gestor on public.costos_maquinas;
create policy costos_maquinas_gestor
  on public.costos_maquinas for all to authenticated
  using ((select public.fn_es_gestor()))
  with check ((select public.fn_es_gestor()));

-- ----------------------------------------------------------------------------
-- 8. Políticas: mermas
-- Insertar como uno mismo; leer todo el historial de la empresa.
-- No se otorgan UPDATE/DELETE: el registro de merma es histórico.
-- ----------------------------------------------------------------------------
drop policy if exists mermas_select_authenticated on public.mermas;
create policy mermas_select_authenticated
  on public.mermas for select to authenticated
  using ((select public.fn_usuario_activo()));

drop policy if exists mermas_insert_propia on public.mermas;
create policy mermas_insert_propia
  on public.mermas for insert to authenticated
  with check (
    (select public.fn_usuario_activo())
    and registrado_por = (select auth.uid())
  );

-- ----------------------------------------------------------------------------
-- 9. Políticas: mantenimientos
-- Mismas reglas que merma. El trigger 03 valida pieza/máquina.
-- ----------------------------------------------------------------------------
drop policy if exists mantenimientos_select_authenticated on public.mantenimientos;
create policy mantenimientos_select_authenticated
  on public.mantenimientos for select to authenticated
  using ((select public.fn_usuario_activo()));

drop policy if exists mantenimientos_insert_propio on public.mantenimientos;
create policy mantenimientos_insert_propio
  on public.mantenimientos for insert to authenticated
  with check (
    (select public.fn_usuario_activo())
    and registrado_por = (select auth.uid())
  );

-- ----------------------------------------------------------------------------
-- 10. Políticas: pedidos
-- Se crean "En proceso" y solo se actualizan mientras estén en proceso.
-- El trigger 03 controla la transición a Confirmado/Cancelado.
-- ----------------------------------------------------------------------------
drop policy if exists pedidos_select_authenticated on public.pedidos;
create policy pedidos_select_authenticated
  on public.pedidos for select to authenticated
  using ((select public.fn_usuario_activo()));

drop policy if exists pedidos_insert_authenticated on public.pedidos;
create policy pedidos_insert_authenticated
  on public.pedidos for insert to authenticated
  with check (
    (select public.fn_usuario_activo())
    and estado = 'En proceso'
    and fecha_recepcion is null
    and fecha_cancelacion is null
  );

drop policy if exists pedidos_update_en_proceso on public.pedidos;
create policy pedidos_update_en_proceso
  on public.pedidos for update to authenticated
  using (
    (select public.fn_usuario_activo())
    and estado = 'En proceso'
  )
  with check ((select public.fn_usuario_activo()));

-- ----------------------------------------------------------------------------
-- 11. Políticas: pedido_items
-- Solo se agregan líneas a pedidos en proceso.
-- ----------------------------------------------------------------------------
drop policy if exists pedido_items_select_authenticated on public.pedido_items;
create policy pedido_items_select_authenticated
  on public.pedido_items for select to authenticated
  using ((select public.fn_usuario_activo()));

drop policy if exists pedido_items_insert_en_proceso on public.pedido_items;
create policy pedido_items_insert_en_proceso
  on public.pedido_items for insert to authenticated
  with check (
    (select public.fn_usuario_activo())
    and exists (
      select 1
        from public.pedidos p
       where p.id = pedido_id
         and p.estado = 'En proceso'
    )
  );

-- ----------------------------------------------------------------------------
-- 12. Privilegios SQL
-- RLS no sustituye los GRANT: se revoca todo y se concede solo lo necesario.
-- ----------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;

grant usage on schema public to anon, authenticated;

-- Lectura operativa
grant select on public.empresa,
                public.plantas,
                public.perfiles,
                public.maquinas,
                public.piezas,
                public.mermas,
                public.mantenimientos,
                public.pedidos,
                public.pedido_items
  to authenticated;

-- Costos: el GRANT permite la consulta, pero RLS devuelve 0 filas a trabajadores.
grant select, insert, update, delete on public.costos_piezas,
                                         public.costos_maquinas
  to authenticated;

-- Catálogo administrado por dueño/gerente (RLS filtra)
grant insert, update, delete on public.plantas to authenticated;
grant insert, update, delete on public.maquinas to authenticated;
grant insert, update, delete on public.piezas to authenticated;

-- Operaciones del MVP
grant update on public.empresa to authenticated;
grant update on public.perfiles to authenticated;      -- trigger limita columnas
grant update on public.piezas to authenticated;        -- trigger limita a stock
grant insert on public.mermas to authenticated;
grant insert on public.mantenimientos to authenticated;
grant insert, update on public.pedidos to authenticated;
grant insert on public.pedido_items to authenticated;

-- Helpers usados por las políticas
grant execute on function public.fn_usuario_activo() to authenticated;
grant execute on function public.fn_rol_actual() to authenticated;
grant execute on function public.fn_es_dueno() to authenticated;
grant execute on function public.fn_es_gestor() to authenticated;

-- service_role es administrativo y nunca se usa desde la app.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
