"""Verify the SQLite schema, examples, migration semantics, reopen, and rollback."""

import re
import sqlite3
import tempfile
from contextlib import contextmanager
from pathlib import Path


DATABASE_DIR = Path(__file__).resolve().parent
PROJECT_DIR = DATABASE_DIR.parents[1]
SCHEMA_FILE = DATABASE_DIR / "schema.sql"
EXAMPLES_FILE = DATABASE_DIR / "examples.sql"
DATABASE_SERVICE_FILE = PROJECT_DIR / "src" / "services" / "database.js"
EXPECTED_TABLES = {
    "empresa",
    "plantas",
    "usuarios",
    "maquinas",
    "piezas",
    "mermas",
    "mantenimientos",
    "pedidos",
    "pedido_items",
    "app_state",
}


def connect(path=":memory:"):
    connection = sqlite3.connect(path)
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


@contextmanager
def database(path=":memory:"):
    connection = connect(path)
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def table_sql(connection):
    rows = connection.execute(
        "SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
    ).fetchall()
    return {name: re.sub(r"\s+", " ", sql).strip().lower() for name, sql in rows}


def verify_runtime_schema(schema):
    source = DATABASE_SERVICE_FILE.read_text(encoding="utf-8")
    match = re.search(r"const SCHEMA_SQL = `([\s\S]*?)`;", source)
    assert match, "Could not find the schema embedded in the Expo database service"
    with database() as runtime_connection, database() as source_connection:
        runtime_connection.executescript(match.group(1))
        source_connection.executescript(schema)
        runtime_tables = table_sql(runtime_connection)
        source_tables = table_sql(source_connection)
        assert runtime_tables == source_tables, "Embedded app schema differs from schema.sql"
        assert set(runtime_tables) == EXPECTED_TABLES, "Unexpected application table set"


def verify_examples_and_rollback(schema, examples):
    with database() as connection:
        connection.executescript(schema)
        connection.executescript(examples)
        count = connection.execute(
            "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
        ).fetchone()[0]
        assert count == 10, f"Expected 10 tables, found {count}"
        remaining_demo_rows = connection.execute(
            """
            SELECT
              (SELECT COUNT(*) FROM empresa WHERE id = 'demo-empresa')
              + (SELECT COUNT(*) FROM plantas WHERE id = 'demo-planta')
              + (SELECT COUNT(*) FROM maquinas WHERE id = 'demo-maquina')
              + (SELECT COUNT(*) FROM piezas WHERE id LIKE 'demo-pieza%')
              + (SELECT COUNT(*) FROM pedidos WHERE id = 'demo-pedido')
              + (SELECT COUNT(*) FROM pedido_items WHERE id = 'demo-item')
            """
        ).fetchone()[0]
        assert remaining_demo_rows == 0, "Example rows were not rolled back"


def verify_migration_and_reopen(schema):
    with tempfile.TemporaryDirectory(prefix="boltstock-sqlite-") as directory:
        database_path = Path(directory) / "migration-test.db"
        state = {
            "company": '{"id":"company-1","nombre":"Test","sector":"Manufactura"}',
            "migration": "1",
        }

        with database(database_path) as connection:
            connection.executescript(schema)
            connection.execute("BEGIN")
            connection.executemany(
                "INSERT INTO app_state (key, value) VALUES (?, ?)",
                state.items(),
            )
            connection.execute(
                "INSERT INTO empresa (id, nombre, sector) VALUES (?, ?, ?)",
                ("company-1", "Test", "Manufactura"),
            )
            connection.execute(
                "INSERT INTO plantas (id, empresa_id, nombre, codigo, terminal) VALUES (?, ?, ?, ?, ?)",
                ("plant-1", "company-1", "Plant", "PL-1", "TERM-1"),
            )
            connection.execute(
                "INSERT INTO maquinas (id, planta_id, tag, nombre) VALUES (?, ?, ?, ?)",
                ("machine-1", "plant-1", "M-1", "Machine"),
            )
            connection.execute(
                "INSERT INTO piezas (id, maquina_id, sku, nombre, stock) VALUES (?, ?, ?, ?, ?)",
                ("part-1", "machine-1", "SKU-1", "Part", 4),
            )
            connection.execute(
                "INSERT INTO pedidos (id, planta_id, codigo, proveedor, estado, fecha_creacion, fecha_llegada) "
                "VALUES (?, ?, ?, ?, ?, ?, ?)",
                ("order-1", "plant-1", "ORDER-1", "Supplier", "En proceso", "2026-01-01", "2026-01-02"),
            )
            connection.execute(
                "INSERT INTO pedido_items (id, pedido_id, pieza_id, sku, nombre, cantidad) "
                "VALUES (?, ?, ?, ?, ?, ?)",
                ("item-1", "order-1", "part-1", "SKU-1", "Part", 2),
            )
            connection.commit()

        with database(database_path) as reopened:
            assert reopened.execute(
                "SELECT value FROM app_state WHERE key = 'migration'"
            ).fetchone()[0] == "1"
            assert reopened.execute("SELECT stock FROM piezas WHERE id = 'part-1'").fetchone()[0] == 4
            assert reopened.execute(
                "SELECT COUNT(*) FROM pedido_items WHERE pedido_id = 'order-1'"
            ).fetchone()[0] == 1
            assert not reopened.execute("PRAGMA foreign_key_check").fetchall()

            reopened.execute("BEGIN")
            reopened.execute(
                "INSERT INTO app_state (key, value) VALUES ('rollback-marker', '1')"
            )
            try:
                reopened.execute(
                    "INSERT INTO plantas (id, empresa_id, nombre, codigo, terminal) "
                    "VALUES ('bad-plant', 'missing-company', 'Bad', 'BAD', 'BAD-TERM')"
                )
            except sqlite3.IntegrityError:
                reopened.rollback()
            else:
                raise AssertionError("Invalid foreign key did not fail")
            assert reopened.execute(
                "SELECT COUNT(*) FROM app_state WHERE key = 'rollback-marker'"
            ).fetchone()[0] == 0

            # A completed marker makes a retry idempotent: the committed state remains singular.
            reopened.execute(
                "INSERT INTO app_state (key, value) VALUES ('migration', '1') "
                "ON CONFLICT(key) DO UPDATE SET value = excluded.value"
            )
            assert reopened.execute(
                "SELECT COUNT(*) FROM app_state WHERE key = 'migration'"
            ).fetchone()[0] == 1


def main():
    schema = SCHEMA_FILE.read_text(encoding="utf-8")
    examples = EXAMPLES_FILE.read_text(encoding="utf-8")
    verify_runtime_schema(schema)
    verify_examples_and_rollback(schema, examples)
    verify_migration_and_reopen(schema)
    print("OK: 10 tables; runtime schema matches; examples, migration, reopen and rollback verified.")


if __name__ == "__main__":
    main()
