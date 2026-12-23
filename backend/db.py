import os
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

ROOT = Path(__file__).parent


def connect(url=None):
    return psycopg.connect(url or os.getenv('DATABASE_URL', 'postgresql://expim@127.0.0.1:55432/expim'), row_factory=dict_row)


def migrate(db):
    db.execute('SELECT pg_advisory_xact_lock(63129521)')
    db.execute('CREATE TABLE IF NOT EXISTS schema_migration (name text PRIMARY KEY)')
    for path in sorted((ROOT / 'migrations').glob('*.sql')):
        if db.execute('SELECT 1 FROM schema_migration WHERE name = %s', (path.name,)).fetchone():
            continue
        db.execute(path.read_text())
        db.execute('INSERT INTO schema_migration VALUES (%s)', (path.name,))


if __name__ == '__main__':
    with connect() as db:
        migrate(db)
