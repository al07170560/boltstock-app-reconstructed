-- ============================================================================
-- BoltStock Industrial - PostgreSQL / Supabase
-- Migración 02: restricciones únicas e índices
-- ============================================================================
-- Estado: PREPARADO PENDIENTE DE EJECUCIÓN.
-- No ejecutar hasta recibir la aprobación del profesor.
--
-- Cada índice responde a una consulta o integridad concreta. No se agregan
-- índices "por si acaso": aumentan escrituras y espacio.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Restricciones únicas
-- ----------------------------------------------------------------------------

-- La app administra una sola empresa (AppContext mantiene `empresaPrincipal`).
-- El índice sobre una expresión constante permite exactamente una fila.
create unique index if not exists ux_empresa_unica
  on public.empresa ((true));

-- Código y terminal de planta únicos dentro de la empresa.
-- La app los muestra como identificadores operativos.
alter table public.plantas
  add constraint plantas_empresa_codigo_key unique (empresa_id, codigo);
alter table public.plantas
  add constraint plantas_empresa_terminal_key unique (empresa_id, terminal);

-- El tag de máquina es el identificador visible (p. ej. JUK-MO-6814).
alter table public.maquinas
  add constraint maquinas_tag_key unique (tag);

-- El SKU se usa para conciliar pedidos y stock (recibirPedido compara por SKU).
alter table public.piezas
  add constraint piezas_sku_key unique (sku);

-- Nombre de usuario visible; la autenticación real es el email de auth.users.
alter table public.perfiles
  add constraint perfiles_nombre_usuario_key unique (nombre_usuario);

-- Código de pedido visible (p. ej. BS-2026-098).
alter table public.pedidos
  add constraint pedidos_codigo_key unique (codigo);

-- Un solo dueño por empresa. Es un índice único parcial: la base impide dos
-- filas con rol 'owner' aunque dos administradores trabajen a la vez.
create unique index if not exists ux_perfiles_un_dueno
  on public.perfiles (empresa_id)
  where rol = 'owner';

-- Coherencia entre estado y fechas del pedido, incluso para inserciones
-- administrativas que no pasan por RLS.
alter table public.pedidos
  add constraint pedidos_fechas_estado_check check (
    (estado = 'En proceso'
      and fecha_recepcion is null
      and fecha_cancelacion is null)
    or (estado = 'Confirmado'
      and fecha_recepcion is not null
      and fecha_cancelacion is null)
    or (estado = 'Cancelado'
      and fecha_cancelacion is not null
      and fecha_recepcion is null)
  );

-- ----------------------------------------------------------------------------
-- Índices para claves foráneas y consultas frecuentes del MVP
-- ----------------------------------------------------------------------------

-- Listado y filtro de plantas por empresa.
create index if not exists idx_plantas_empresa
  on public.plantas (empresa_id);

-- Equipo por empresa / planta y filtro de roles activos.
create index if not exists idx_perfiles_empresa
  on public.perfiles (empresa_id);
create index if not exists idx_perfiles_planta
  on public.perfiles (planta_id);
create index if not exists idx_perfiles_rol_activo
  on public.perfiles (rol)
  where activo;

-- Inventario por planta y por máquina.
create index if not exists idx_maquinas_planta
  on public.maquinas (planta_id);
create index if not exists idx_piezas_maquina
  on public.piezas (maquina_id);

-- Historial de merma: por pieza, por fecha descendente, por categoría y por autor.
create index if not exists idx_mermas_pieza
  on public.mermas (pieza_id);
create index if not exists idx_mermas_fecha
  on public.mermas (fecha desc);
create index if not exists idx_mermas_categoria
  on public.mermas (categoria);
create index if not exists idx_mermas_registrado_por
  on public.mermas (registrado_por);

-- Historial de mantenimiento: reporte por máquina ordenado por fecha,
-- y filtros por pieza/autor.
create index if not exists idx_mantenimientos_maquina_fecha
  on public.mantenimientos (maquina_id, fecha desc);
create index if not exists idx_mantenimientos_pieza
  on public.mantenimientos (pieza_id);
create index if not exists idx_mantenimientos_registrado_por
  on public.mantenimientos (registrado_por);

-- Bandeja de pedidos: por planta + estado y por fecha de creación.
create index if not exists idx_pedidos_planta_estado
  on public.pedidos (planta_id, estado);
create index if not exists idx_pedidos_fecha
  on public.pedidos (fecha_creacion desc);

-- Detalle y conciliación de pedidos.
create index if not exists idx_pedido_items_pedido
  on public.pedido_items (pedido_id);
create index if not exists idx_pedido_items_pieza
  on public.pedido_items (pieza_id);
