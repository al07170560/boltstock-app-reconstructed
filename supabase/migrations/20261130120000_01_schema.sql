-- ============================================================================
-- BoltStock Industrial - PostgreSQL / Supabase
-- Migración 01: esquema base
-- ============================================================================
-- Estado: PREPARADO PENDIENTE DE EJECUCIÓN.
-- No ejecutar hasta recibir la aprobación del profesor.
--
-- Este archivo crea las 11 tablas de la aplicación en el esquema `public`.
-- `auth.users` es administrada por Supabase Auth y NO se crea aquí; solo se
-- referencia mediante clave foránea desde `public.perfiles`.
--
-- Orden de dependencias:
--   empresa -> plantas -> perfiles -> maquinas -> piezas -> costos_* ->
--   mermas -> mantenimientos -> pedidos -> pedido_items
--
-- Las claves foráneas se declaran en línea para crear las tablas en orden de
-- dependencia. Los índices y restricciones adicionales están en la migración 02.
-- ============================================================================

-- gen_random_uuid() es parte del núcleo de PostgreSQL 13+ (no requiere extensión).

-- ----------------------------------------------------------------------------
-- 1. empresa
-- La aplicación administra una sola empresa. La restricción de fila única se
-- agrega en la migración 02.
-- ----------------------------------------------------------------------------
create table if not exists public.empresa (
  id            uuid primary key default gen_random_uuid(),
  nombre        text not null,
  sector        text not null default 'Manufactura e Industria',
  creado_en     timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint empresa_nombre_check
    check (char_length(btrim(nombre)) between 1 and 120),
  constraint empresa_sector_check
    check (char_length(btrim(sector)) between 1 and 120)
);

comment on table public.empresa is
  'Empresa única del MVP BoltStock. Contiene datos generales editables por dueño o gerente.';

-- ----------------------------------------------------------------------------
-- 2. plantas
-- Una empresa tiene entre 1 y 3 plantas (límite validado por trigger en 03).
-- ----------------------------------------------------------------------------
create table if not exists public.plantas (
  id            uuid primary key default gen_random_uuid(),
  empresa_id    uuid not null
                references public.empresa (id) on delete restrict on update cascade,
  nombre        text not null,
  codigo        text not null,
  terminal      text not null,
  activa        boolean not null default true,
  creado_en     timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint plantas_nombre_check
    check (char_length(btrim(nombre)) between 1 and 120),
  constraint plantas_codigo_check
    check (char_length(btrim(codigo)) between 1 and 40),
  constraint plantas_terminal_check
    check (char_length(btrim(terminal)) between 1 and 40)
);

comment on table public.plantas is
  'Plantas de la empresa. Agrupan usuarios, máquinas y pedidos.';

-- ----------------------------------------------------------------------------
-- 3. perfiles
-- Identidad de aplicación enlazada 1:1 con auth.users.
-- No se guardan contraseñas, PIN ni hashes: los administra Supabase Auth.
-- ----------------------------------------------------------------------------
create table if not exists public.perfiles (
  id              uuid primary key
                  references auth.users (id) on delete cascade on update cascade,
  empresa_id      uuid not null
                  references public.empresa (id) on delete restrict on update cascade,
  planta_id       uuid
                  references public.plantas (id) on delete set null on update cascade,
  rol             text not null default 'worker',
  nombre          text not null,
  nombre_usuario  text not null,
  activo          boolean not null default true,
  creado_en       timestamptz not null default now(),
  actualizado_en  timestamptz not null default now(),
  constraint perfiles_rol_check
    check (rol in ('owner', 'manager', 'worker')),
  constraint perfiles_nombre_check
    check (char_length(btrim(nombre)) between 1 and 120),
  constraint perfiles_nombre_usuario_check
    check (nombre_usuario ~ '^[a-z0-9][a-z0-9._-]{2,39}$')
);

comment on table public.perfiles is
  'Perfil de aplicación por usuario de Supabase Auth. `rol` nunca se toma de metadata editable por el usuario.';
comment on column public.perfiles.rol is
  'owner = dueño; manager = gerente; worker = trabajador. Se asigna con scripts administrativos.';

-- ----------------------------------------------------------------------------
-- 4. maquinas
-- ----------------------------------------------------------------------------
create table if not exists public.maquinas (
  id            uuid primary key default gen_random_uuid(),
  planta_id     uuid not null
                references public.plantas (id) on delete restrict on update cascade,
  tag           text not null,
  nombre        text not null,
  detalles      text,
  creado_en     timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint maquinas_tag_check
    check (char_length(btrim(tag)) between 1 and 40),
  constraint maquinas_nombre_check
    check (char_length(btrim(nombre)) between 1 and 160),
  constraint maquinas_detalles_check
    check (detalles is null or char_length(detalles) <= 500)
);

comment on table public.maquinas is
  'Máquinas registradas en una planta. El tag identifica la máquina y es único.';

-- ----------------------------------------------------------------------------
-- 5. piezas
-- El SKU es único a nivel de empresa porque la app lo usa como identificador
-- operativo al recibir pedidos (ver docs/database/01_analisis.md).
-- ----------------------------------------------------------------------------
create table if not exists public.piezas (
  id            uuid primary key default gen_random_uuid(),
  maquina_id    uuid not null
                references public.maquinas (id) on delete restrict on update cascade,
  sku           text not null,
  nombre        text not null,
  stock         integer not null default 0,
  stock_minimo  integer not null default 0,
  unidad        text not null default 'Piezas',
  tamano        text,
  creado_en     timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint piezas_sku_check
    check (char_length(btrim(sku)) between 1 and 60),
  constraint piezas_nombre_check
    check (char_length(btrim(nombre)) between 1 and 160),
  constraint piezas_stock_check
    check (stock >= 0),
  constraint piezas_stock_minimo_check
    check (stock_minimo >= 0),
  constraint piezas_unidad_check
    check (char_length(btrim(unidad)) between 1 and 40),
  constraint piezas_tamano_check
    check (tamano is null or tamano in ('pequena', 'mediana', 'grande'))
);

comment on table public.piezas is
  'Refacciones por máquina. Los costos viven en `costos_piezas` para poder aplicar RLS.';

-- ----------------------------------------------------------------------------
-- 6. costos_piezas
-- Tabla 1:1 separada de `piezas` por seguridad: PostgreSQL aplica RLS por fila,
-- no por columna, y los trabajadores no deben leer costos.
-- La ausencia de fila significa "costo no configurado".
-- ----------------------------------------------------------------------------
create table if not exists public.costos_piezas (
  pieza_id       uuid primary key
                 references public.piezas (id) on delete cascade on update cascade,
  costo_unitario numeric(12, 2) not null,
  actualizado_en timestamptz not null default now(),
  constraint costos_piezas_costo_check
    check (costo_unitario >= 0)
);

comment on table public.costos_piezas is
  'Costo unitario opcional por pieza. Solo dueño y gerente pueden leerlo o editarlo.';

-- ----------------------------------------------------------------------------
-- 7. costos_maquinas
-- Misma razón de seguridad que costos_piezas. Ausencia = costo no configurado.
-- ----------------------------------------------------------------------------
create table if not exists public.costos_maquinas (
  maquina_id           uuid primary key
                       references public.maquinas (id) on delete cascade on update cascade,
  costo_hora_detenida  numeric(12, 2) not null,
  actualizado_en       timestamptz not null default now(),
  constraint costos_maquinas_costo_check
    check (costo_hora_detenida >= 0)
);

comment on table public.costos_maquinas is
  'Costo por hora detenida por máquina. Solo dueño y gerente pueden leerlo o editarlo.';

-- ----------------------------------------------------------------------------
-- 8. mermas
-- Registro histórico. La fecha se guarda como date (día operativo).
-- `registrado_por` debe ser auth.uid(); la política RLS lo exige en INSERT.
-- ----------------------------------------------------------------------------
create table if not exists public.mermas (
  id             uuid primary key default gen_random_uuid(),
  pieza_id       uuid not null
                 references public.piezas (id) on delete restrict on update cascade,
  categoria      text not null,
  cantidad       integer not null,
  causa          text not null,
  fecha          date not null default current_date,
  registrado_por uuid not null
                 references public.perfiles (id) on delete restrict on update cascade,
  creado_en      timestamptz not null default now(),
  constraint mermas_categoria_check
    check (categoria in ('rotas', 'fueraDeMedida', 'incompletas')),
  constraint mermas_cantidad_check
    check (cantidad > 0),
  constraint mermas_causa_check
    check (char_length(btrim(causa)) between 1 and 500)
);

comment on table public.mermas is
  'Piezas rotas, fuera de medida o incompletas. No modifica el stock automáticamente.';

-- ----------------------------------------------------------------------------
-- 9. mantenimientos
-- `fecha` conserva la marca de tiempo porque la app registra el instante ISO.
-- ----------------------------------------------------------------------------
create table if not exists public.mantenimientos (
  id                    uuid primary key default gen_random_uuid(),
  maquina_id            uuid not null
                        references public.maquinas (id) on delete restrict on update cascade,
  pieza_id              uuid
                        references public.piezas (id) on delete restrict on update cascade,
  cantidad_reemplazada  integer not null default 0,
  horas_detenidas       numeric(8, 2) not null default 0,
  piezas_perdidas       integer not null default 0,
  causa                 text not null,
  fecha                 timestamptz not null default now(),
  registrado_por        uuid not null
                        references public.perfiles (id) on delete restrict on update cascade,
  creado_en             timestamptz not null default now(),
  constraint mantenimientos_cantidad_check
    check (cantidad_reemplazada >= 0),
  constraint mantenimientos_horas_check
    check (horas_detenidas >= 0),
  constraint mantenimientos_perdidas_check
    check (piezas_perdidas >= 0),
  constraint mantenimientos_causa_check
    check (char_length(btrim(causa)) between 1 and 500),
  constraint mantenimientos_pieza_requerida_check
    check (cantidad_reemplazada = 0 or pieza_id is not null)
);

comment on table public.mantenimientos is
  'Intervenciones de mantenimiento y paros. Puede descontar stock; la operación transaccional se integrará después.';

-- ----------------------------------------------------------------------------
-- 10. pedidos
-- Estados con los mismos valores que usa la app.
-- ----------------------------------------------------------------------------
create table if not exists public.pedidos (
  id               uuid primary key default gen_random_uuid(),
  planta_id        uuid not null
                   references public.plantas (id) on delete restrict on update cascade,
  codigo           text not null,
  proveedor        text not null,
  tamano           text,
  estado           text not null default 'En proceso',
  fecha_creacion   date not null default current_date,
  fecha_llegada    date not null,
  fecha_recepcion  date,
  fecha_cancelacion date,
  creado_en        timestamptz not null default now(),
  actualizado_en   timestamptz not null default now(),
  constraint pedidos_codigo_check
    check (char_length(btrim(codigo)) between 1 and 40),
  constraint pedidos_proveedor_check
    check (char_length(btrim(proveedor)) between 1 and 160),
  constraint pedidos_tamano_check
    check (tamano is null or tamano in ('pequena', 'mediana', 'grande')),
  constraint pedidos_estado_check
    check (estado in ('En proceso', 'Confirmado', 'Cancelado'))
);

comment on table public.pedidos is
  'Órdenes de compra/despacho por planta. El estado solo avanza con el trigger de la migración 03.';

-- ----------------------------------------------------------------------------
-- 11. pedido_items
-- Guarda una instantánea de SKU y nombre para conservar el histórico aunque la
-- pieza cambie o se elimine; `pieza_id` es opcional.
-- ----------------------------------------------------------------------------
create table if not exists public.pedido_items (
  id         uuid primary key default gen_random_uuid(),
  pedido_id  uuid not null
             references public.pedidos (id) on delete cascade on update cascade,
  pieza_id   uuid
             references public.piezas (id) on delete set null on update cascade,
  sku        text not null,
  nombre     text not null,
  cantidad   integer not null,
  constraint pedido_items_sku_check
    check (char_length(btrim(sku)) between 1 and 60),
  constraint pedido_items_nombre_check
    check (char_length(btrim(nombre)) between 1 and 160),
  constraint pedido_items_cantidad_check
    check (cantidad > 0)
);

comment on table public.pedido_items is
  'Líneas de un pedido. Desnormaliza sku/nombre como instantánea histórica.';
