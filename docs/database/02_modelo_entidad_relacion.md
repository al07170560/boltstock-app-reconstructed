# 02. Modelo entidad-relación

**Motor:** PostgreSQL 17 (Supabase)
**Diagrama editable:** [`diagrama_er.mmd`](./diagrama_er.mmd)
**Diagrama visual:** [`diagrama_er.svg`](./diagrama_er.svg)

---

## 1. Diagrama general

```mermaid
erDiagram
    EMPRESA ||--o{ PLANTAS : "tiene 1..3"
    EMPRESA ||--o{ PERFILES : "agrupa"
    PLANTAS ||--o{ PERFILES : "asigna"
    PLANTAS ||--o{ MAQUINAS : "contiene"
    PLANTAS ||--o{ PEDIDOS : "recibe"
    MAQUINAS ||--o{ PIEZAS : "usa"
    MAQUINAS ||--o{ MANTENIMIENTOS : "registra"
    PIEZAS ||--o{ MERMAS : "presenta"
    PIEZAS |o--o{ MANTENIMIENTOS : "se reemplaza en"
    PIEZAS |o--o{ PEDIDO_ITEMS : "se pide en"
    PEDIDOS ||--|{ PEDIDO_ITEMS : "contiene"
    PIEZAS ||--o| COSTOS_PIEZAS : "costo opcional"
    MAQUINAS ||--o| COSTOS_MAQUINAS : "costo opcional"
    PERFILES ||--o{ MERMAS : "registra"
    PERFILES ||--o{ MANTENIMIENTOS : "registra"

    EMPRESA {
        uuid id PK
        text nombre
        text sector
        timestamptz creado_en
        timestamptz actualizado_en
    }

    PLANTAS {
        uuid id PK
        uuid empresa_id FK
        text nombre
        text codigo UK
        text terminal UK
        boolean activa
        timestamptz creado_en
        timestamptz actualizado_en
    }

    PERFILES {
        uuid id PK "auth.users.id"
        uuid empresa_id FK
        uuid planta_id FK "opcional"
        text rol "owner|manager|worker"
        text nombre
        text nombre_usuario UK
        boolean activo
        timestamptz creado_en
        timestamptz actualizado_en
    }

    MAQUINAS {
        uuid id PK
        uuid planta_id FK
        text tag UK
        text nombre
        text detalles
        timestamptz creado_en
        timestamptz actualizado_en
    }

    PIEZAS {
        uuid id PK
        uuid maquina_id FK
        text sku UK
        text nombre
        integer stock
        integer stock_minimo
        text unidad
        text tamano
        timestamptz creado_en
        timestamptz actualizado_en
    }

    COSTOS_PIEZAS {
        uuid pieza_id PK "FK 1:1"
        numeric costo_unitario
        timestamptz actualizado_en
    }

    COSTOS_MAQUINAS {
        uuid maquina_id PK "FK 1:1"
        numeric costo_hora_detenida
        timestamptz actualizado_en
    }

    MERMAS {
        uuid id PK
        uuid pieza_id FK
        text categoria
        integer cantidad
        text causa
        date fecha
        uuid registrado_por FK
        timestamptz creado_en
    }

    MANTENIMIENTOS {
        uuid id PK
        uuid maquina_id FK
        uuid pieza_id FK "opcional"
        integer cantidad_reemplazada
        numeric horas_detenidas
        integer piezas_perdidas
        text causa
        timestamptz fecha
        uuid registrado_por FK
        timestamptz creado_en
    }

    PEDIDOS {
        uuid id PK
        uuid planta_id FK
        text codigo UK
        text proveedor
        text tamano
        text estado
        date fecha_creacion
        date fecha_llegada
        date fecha_recepcion
        date fecha_cancelacion
        timestamptz creado_en
        timestamptz actualizado_en
    }

    PEDIDO_ITEMS {
        uuid id PK
        uuid pedido_id FK
        uuid pieza_id FK "opcional"
        text sku
        text nombre
        integer cantidad
    }
```

> Si el visor no interpreta Mermaid, abre `diagrama_er.svg` o revisa `diagrama_er.mmd` en <https://mermaid.live>.

---

## 2. Explicación de cada relación

### 2.1. Empresa → Plantas (1 a 1..3)

- Una empresa tiene **entre 1 y 3 plantas**.
- El límite superior lo impone el trigger `fn_validar_limite_plantas`.
- El mínimo lo impone `fn_validar_minimo_plantas` al borrar.
- `plantas.codigo` y `plantas.terminal` son únicos dentro de la empresa.

La app ya valida esto en `businessRules.js` (`MAX_PLANTAS = 3`, `agregarPlanta`, `eliminarPlanta`). La base lo refuerza.

### 2.2. Empresa → Perfiles

- Un perfil pertenece a la empresa.
- `perfiles.id` es el mismo UUID de `auth.users.id`.
- Un usuario puede quedar sin planta (`planta_id` nullable) y perderla si la planta se elimina (`ON DELETE SET NULL`).

### 2.3. Plantas → Máquinas (1 a muchas)

- Cada máquina pertenece a una planta.
- No se puede borrar una planta con máquinas (`ON DELETE RESTRICT`).
- `maquinas.tag` es único a nivel global porque es el identificador visible en la app.

### 2.4. Máquinas → Piezas (1 a muchas)

- Cada pieza pertenece a una máquina.
- `piezas.sku` es único a nivel de empresa porque la app concilia por SKU (`recibirPedido` en `AppContext.js`).
- No se puede borrar una máquina con piezas.

### 2.5. Piezas → Costos (1 a 0..1)

- `costos_piezas.pieza_id` es PK y FK.
- Si no hay fila, el costo no está configurado.
- Se borra en cascada con la pieza.
- Solo dueño y gerente pueden leerla.

### 2.6. Máquinas → Costos (1 a 0..1)

- Igual que el anterior, con `costo_hora_detenida`.
- La app calcula el costo de producción detenida como `horas_detenidas × costo_hora_detenida` (`resumirMantenimientos`).

### 2.7. Piezas → Mermas (1 a muchas)

- Una merma siempre pertenece a una pieza.
- `registrado_por` debe ser el usuario autenticado (`auth.uid()`), y RLS lo exige en el `INSERT`.
- No se puede borrar una pieza con mermas (`ON DELETE RESTRICT`).

### 2.8. Máquinas → Mantenimientos (1 a muchas)

- Un mantenimiento pertenece a una máquina.
- Opcionalmente indica la pieza reemplazada.
- Si hay pieza, un trigger valida que pertenezca a esa máquina.
- `registrado_por` debe ser el usuario autenticado.

### 2.9. Pedidos → Líneas (1 a 1..muchas)

- Un pedido tiene al menos una línea en la práctica, aunque la base no obliga a tenerla al crear el pedido vacío.
- Al borrar un pedido, sus líneas se borran en cascada.
- `pedido_items` guarda `sku` y `nombre` como **instantánea histórica**, aunque la pieza cambie o se elimine.

### 2.10. Pedidos y estados

- Nace en `En proceso`.
- Solo puede pasar a `Confirmado` o `Cancelado`.
- Un pedido cerrado no puede reabrirse ni cambiar de planta, código o fecha de creación.
- El trigger `fn_validar_transicion_pedido` completa la fecha de recepción o cancelación.

---

## 3. Cardinalidades resumidas

| Relación | Cardinalidad | Borrado |
| --- | --- | --- |
| empresa → plantas | 1 : 1..3 | RESTRICT |
| empresa → perfiles | 1 : N | RESTRICT |
| plantas → perfiles | 1 : N (opcional) | SET NULL |
| plantas → maquinas | 1 : N | RESTRICT |
| plantas → pedidos | 1 : N | RESTRICT |
| auth.users → perfiles | 1 : 0..1 | CASCADE |
| maquinas → piezas | 1 : N | RESTRICT |
| maquinas → mantenimientos | 1 : N | RESTRICT |
| piezas → mermas | 1 : N | RESTRICT |
| piezas → mantenimientos | 1 : N (opcional) | RESTRICT |
| piezas → pedido_items | 1 : N (opcional) | SET NULL |
| pedidos → pedido_items | 1 : 1..N | CASCADE |
| piezas → costos_piezas | 1 : 0..1 | CASCADE |
| maquinas → costos_maquinas | 1 : 0..1 | CASCADE |
| perfiles → mermas | 1 : N | RESTRICT |
| perfiles → mantenimientos | 1 : N | RESTRICT |

---

## 4. Diferencias con el esquema SQLite

| SQLite (`src/database/schema.sql`) | PostgreSQL | Explicación |
| --- | --- | --- |
| `usuarios` con `credencial_hash` | `perfiles` + `auth.users` | La autenticación se delega a Supabase Auth. |
| `piezas.costo_unitario` | `costos_piezas` | RLS por fila, no por columna. |
| `maquinas.costo_hora_detenida` | `costos_maquinas` | Misma razón. |
| `plantas.codigo UNIQUE` global | único por `empresa_id` | Coherente con una empresa única; deja espacio a multiempresa. |
| `maquinas.planta_id ON DELETE CASCADE` | `ON DELETE RESTRICT` | Evita perder historial por accidente. |
| `piezas.maquina_id ON DELETE CASCADE` | `ON DELETE RESTRICT` | Igual. |
| `mermas.pieza_id ON DELETE CASCADE` | `ON DELETE RESTRICT` | El historial de merma no debe desaparecer. |
| `mantenimientos.maquina_id ON DELETE CASCADE` | `ON DELETE RESTRICT` | Igual. |
| `pedidos.planta_id ON DELETE CASCADE` | `ON DELETE RESTRICT` | Igual. |
| `app_state` | no existe | Es persistencia de interfaz, no negocio. |
| `fecha TEXT` | `date` / `timestamptz` | Tipo correcto para consultas y reportes. |
| IDs de texto (`planta-1`, `p1`) | `uuid` | Identificadores seguros y estables. |

---

## 5. Por qué no hay tabla de auditoría

La app actual no muestra un historial de cambios por usuario. Agregar una tabla de auditoría habría sido **inventar una función que el producto no tiene**. Lo que sí existe y se conserva es:

- `registrado_por` en mermas y mantenimientos.
- `creado_en` / `actualizado_en` en las tablas editables.
- El historial natural de mermas, mantenimientos y pedidos.

Si el profesor pide auditoría completa, se puede agregar después con una tabla `auditoria` y triggers, pero no forma parte de este alcance.
