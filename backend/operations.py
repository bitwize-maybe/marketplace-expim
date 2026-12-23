from .fifo import allocate

FEE_KINDS = ('commission', 'logistics', 'advertising')


class NotFound(ValueError):
    pass


def lock_product(db, product_id):
    if not db.execute('SELECT id FROM product WHERE id = %s FOR UPDATE', (product_id,)).fetchone():
        raise NotFound(f'Unknown product {product_id}.')


def replay(db, product_id):
    lots = db.execute('SELECT * FROM receipt_lot WHERE product_id = %s', (product_id,)).fetchall()
    sales = db.execute('SELECT s.* FROM sale s JOIN listing l ON l.id = s.listing_id WHERE l.product_id = %s', (product_id,)).fetchall()
    rows, _ = allocate(product_id, lots, sales)
    db.execute('DELETE FROM fifo_allocation a USING receipt_lot r WHERE a.lot_id = r.id AND r.product_id = %s', (product_id,))
    with db.cursor() as cur:
        cur.executemany('INSERT INTO fifo_allocation (sale_id, lot_id, quantity) VALUES (%s,%s,%s)', rows)


def add_receipt(db, product_id, effective_on, quantity, unit_cost_kopecks):
    lock_product(db, product_id)
    row = db.execute('''INSERT INTO receipt_lot (product_id, effective_on, quantity, unit_cost_kopecks)
                        VALUES (%s,%s,%s,%s) RETURNING *''', (product_id, effective_on, quantity, unit_cost_kopecks)).fetchone()
    replay(db, product_id)
    return row


def add_sale(db, listing_id, effective_on, quantity, unit_price_kopecks, fees=None):
    listing = db.execute('SELECT product_id FROM listing WHERE id = %s', (listing_id,)).fetchone()
    if not listing:
        raise NotFound(f'Unknown listing {listing_id}.')
    lock_product(db, listing['product_id'])
    sale = db.execute('''INSERT INTO sale (listing_id, effective_on, quantity, unit_price_kopecks)
                         VALUES (%s,%s,%s,%s) RETURNING *''', (listing_id, effective_on, quantity, unit_price_kopecks)).fetchone()
    for kind, amount in (fees or {}).items():
        if amount:
            db.execute('INSERT INTO financial_operation (sale_id, kind, amount_kopecks) VALUES (%s,%s,%s)', (sale['id'], kind, amount))
    replay(db, listing['product_id'])
    return sale
