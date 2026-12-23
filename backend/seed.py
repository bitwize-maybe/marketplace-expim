from datetime import date

from .db import connect
from .operations import FEE_KINDS, add_receipt, add_sale


def seed(db):
    if not db.execute("INSERT INTO applied_seed VALUES ('december-2025') ON CONFLICT DO NOTHING RETURNING name").fetchone():
        return
    products = {sku: db.execute('INSERT INTO product (sku,name) VALUES (%s,%s) RETURNING id',
                                (sku, name)).fetchone()['id'] for sku, name in [('A', 'Товар А'), ('B', 'Товар Б')]}
    markets = {code: db.execute('INSERT INTO marketplace (code) VALUES (%s) RETURNING id', (code,)).fetchone()['id'] for code in ('Ozon', 'WB')}
    listings = {}
    for sku, market in [('A', 'Ozon'), ('A', 'WB'), ('B', 'Ozon')]:
        listings[sku, market] = db.execute('INSERT INTO listing (product_id,marketplace_id,external_sku) VALUES (%s,%s,%s) RETURNING id',
                                           (products[sku], markets[market], f'{market}-{sku}')).fetchone()['id']
    for day, sku, quantity, cost in [(1, 'A', 1, 800), (3, 'A', 3, 1000), (4, 'B', 5, 600)]:
        add_receipt(db, products[sku], date(2025, 12, day), quantity, cost * 100)
    for day, sku, market, qty, price, fees in [(5, 'A', 'Ozon', 2, 1500, (300, 100, 150)),
                                               (6, 'A', 'WB', 1, 1500, (150, 50, 100)),
                                               (7, 'B', 'Ozon', 2, 1200, (240, 120, 80))]:
        add_sale(db, listings[sku, market], date(2025, 12, day), qty, price * 100,
                 {kind: fee * 100 for kind, fee in zip(FEE_KINDS, fees)})


if __name__ == '__main__':
    with connect() as db:
        seed(db)
