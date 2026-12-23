from decimal import Decimal, localcontext

from .db import ROOT
from .operations import FEE_KINDS, NotFound

REPORT_SQL = (ROOT / 'sql/report_sales.sql').read_text()
INVENTORY_SQL = (ROOT / 'sql/inventory.sql').read_text()
AMOUNTS = ('revenue_kopecks', 'cogs_kopecks', *(f'{kind}_kopecks' for kind in FEE_KINDS))
SALE_SELECT = '''SELECT s.*, l.product_id, p.name AS product_name, m.id AS marketplace_id,
                        m.code AS marketplace_code, l.external_sku
                 FROM sale s JOIN listing l ON l.id = s.listing_id
                 JOIN product p ON p.id = l.product_id JOIN marketplace m ON m.id = l.marketplace_id'''


def metrics(rows):
    sums = {field: sum(int(row[field]) for row in rows) for field in AMOUNTS}
    revenue = sums['revenue_kopecks']
    expenses = sum(sums[f'{kind}_kopecks'] for kind in FEE_KINDS)
    profit = revenue - sums['cogs_kopecks'] - expenses
    margin = None
    if revenue:
        numerator = Decimal(profit * 100)
        with localcontext() as ctx:
            ctx.prec = max(ctx.prec, numerator.adjusted() + 5)
            margin = round(numerator / revenue, 2)
    return {**sums, 'expenses_kopecks': expenses, 'profit_kopecks': profit,
            'margin_percent': margin}


def breakdown(rows, id_field, label_field):
    groups = {}
    for row in rows:
        groups.setdefault((row[id_field], row[label_field]), []).append(row)
    return [{id_field: key, label_field: label, **metrics(group)} for (key, label), group in groups.items()]


def report(db, filters):
    rows = db.execute(REPORT_SQL, filters).fetchall()
    inventory = db.execute(INVENTORY_SQL, filters).fetchall()
    for item in inventory:
        for field in ('quantity', 'value_kopecks'):
            item[field] = int(item[field])
    return {'totals': metrics(rows), 'by_product': breakdown(rows, 'product_id', 'product_name'),
            'by_marketplace': breakdown(rows, 'marketplace_id', 'marketplace_code'), 'inventory': inventory,
            'inventory_value_kopecks': sum(item['value_kopecks'] for item in inventory),
            'inventory_quantity': sum(item['quantity'] for item in inventory)}


def catalog(db):
    return {'products': db.execute('SELECT * FROM product ORDER BY id').fetchall(),
            'marketplaces': db.execute('SELECT * FROM marketplace ORDER BY id').fetchall(),
            'listings': db.execute('SELECT * FROM listing ORDER BY id').fetchall()}


def receipts(db, filters):
    return db.execute('''SELECT r.*, p.name AS product_name FROM receipt_lot r JOIN product p ON p.id = r.product_id
                         WHERE r.effective_on BETWEEN %(start)s AND %(end)s
                         AND (%(product_id)s::bigint IS NULL OR p.id = %(product_id)s)
                         ORDER BY r.effective_on, r.id''', filters).fetchall()


def sales(db, filters):
    rows = db.execute(SALE_SELECT + ''' WHERE s.effective_on BETWEEN %(start)s AND %(end)s
                         AND (%(product_id)s::bigint IS NULL OR p.id = %(product_id)s)
                         AND (%(marketplace_id)s::bigint IS NULL OR m.id = %(marketplace_id)s)
                         ORDER BY s.effective_on, s.id''', filters).fetchall()
    return [{**row, 'detail_url': f"/api/sales/{row['id']}"} for row in rows]


def sale_detail(db, sale_id):
    sale = db.execute(SALE_SELECT + ' WHERE s.id = %s', (sale_id,)).fetchone()
    if not sale:
        raise NotFound(f'Unknown sale {sale_id}.')
    fees = db.execute('SELECT kind, amount_kopecks FROM financial_operation WHERE sale_id = %s ORDER BY id', (sale_id,)).fetchall()
    lots = db.execute('''SELECT a.lot_id, r.effective_on, a.quantity, r.unit_cost_kopecks FROM fifo_allocation a
                         JOIN receipt_lot r ON r.id = a.lot_id WHERE a.sale_id = %s ORDER BY r.effective_on, r.id''', (sale_id,)).fetchall()
    for lot in lots:
        lot['subtotal_kopecks'] = lot['quantity'] * lot['unit_cost_kopecks']
    amounts = dict.fromkeys(AMOUNTS, 0)
    amounts.update({f"{fee['kind']}_kopecks": fee['amount_kopecks'] for fee in fees})
    amounts['revenue_kopecks'] = sale['quantity'] * sale['unit_price_kopecks']
    amounts['cogs_kopecks'] = sum(lot['subtotal_kopecks'] for lot in lots)
    return {**sale, **metrics([amounts]), 'expenses': fees, 'allocations': lots}
