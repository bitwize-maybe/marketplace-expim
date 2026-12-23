import os
import unittest
from datetime import date
from decimal import Decimal
from uuid import uuid4

from backend.fifo import StockShortage, allocate


class FifoTest(unittest.TestCase):
    def test_shared_product_fifo(self):
        def row(day, record_id, qty):
            return dict(effective_on=date(2025, 12, day), id=record_id, quantity=qty)

        lots = [row(3, 2, 3), row(1, 1, 1)]
        sales = [row(6, 2, 1), row(5, 1, 2)]
        splits, remaining = allocate(1, lots, sales)
        self.assertEqual(splits, [(1, 1, 1), (1, 2, 1), (2, 2, 1)])
        self.assertEqual(remaining, {2: 1})


@unittest.skipUnless(os.getenv('TEST_DATABASE_URL'), 'set TEST_DATABASE_URL to an isolated local test database')
class AccountingTest(unittest.TestCase):
    def setUp(self):
        from psycopg import sql
        from psycopg.conninfo import conninfo_to_dict
        from backend.db import connect, migrate
        from backend.seed import seed

        url = os.environ['TEST_DATABASE_URL']
        target = conninfo_to_dict(url)
        if target.get('dbname') != 'expim_test' or target.get('host') not in ('127.0.0.1', 'localhost', '::1'):
            self.fail('Tests require an explicit loopback host and expim_test database.')
        self.db = connect(url)
        self.addCleanup(self.db.close)
        self.addCleanup(self.db.rollback)
        schema = sql.Identifier('expim_test_' + uuid4().hex)
        self.db.execute(sql.SQL('CREATE SCHEMA {}').format(schema))
        self.db.execute(sql.SQL('SET LOCAL search_path TO {}').format(schema))
        migrate(self.db)
        seed(self.db)
        seed(self.db)
        self.filters = dict(start=date(2025, 12, 1), end=date(2025, 12, 31), product_id=None, marketplace_id=None)

    def test_seed_report(self):
        from backend.reports import report, sale_detail, sales

        data = report(self.db, self.filters)
        totals = data['totals']
        self.assertEqual([totals[k] for k in ('revenue_kopecks', 'cogs_kopecks', 'expenses_kopecks', 'profit_kopecks', 'margin_percent')],
                         [690000, 400000, 129000, 161000, Decimal('23.33')])
        self.assertEqual({r['product_name']: r['profit_kopecks'] for r in data['by_product']}, {'Товар А': 85000, 'Товар Б': 76000})
        self.assertEqual({r['marketplace_code']: r['profit_kopecks'] for r in data['by_marketplace']}, {'Ozon': 141000, 'WB': 20000})
        self.assertEqual([(r['quantity'], r['value_kopecks']) for r in data['inventory']], [(1, 100000), (3, 180000)])
        self.assertEqual((data['inventory_quantity'], data['inventory_value_kopecks']), (4, 280000))
        details = [sale_detail(self.db, r['id']) for r in sales(self.db, self.filters)]
        self.assertEqual([r['cogs_kopecks'] for r in details], [180000, 100000, 120000])
        self.assertEqual([lot['subtotal_kopecks'] for lot in details[0]['allocations']], [80000, 100000])
        self.assertEqual([f['amount_kopecks'] for f in details[0]['expenses']], [30000, 10000, 15000])
        day = date(2025, 12, 6)
        narrow = report(self.db, dict(self.filters, start=day, end=day, marketplace_id=details[1]['marketplace_id']))
        self.assertEqual((narrow['totals']['cogs_kopecks'], narrow['inventory_value_kopecks']), (100000, 400000))

    def test_backdated_write(self):
        from backend.operations import add_receipt, add_sale
        from backend.reports import report, sale_detail, sales

        ozon, wb, _ = sales(self.db, self.filters)
        add_receipt(self.db, ozon['product_id'], date(2025, 12, 2), 1, 90000)
        data = report(self.db, self.filters)
        self.assertEqual(sale_detail(self.db, ozon['id'])['cogs_kopecks'], 170000)
        self.assertEqual(sale_detail(self.db, wb['id'])['cogs_kopecks'], 100000)
        self.assertEqual((data['totals']['profit_kopecks'], data['inventory_value_kopecks']), (171000, 380000))
        with self.assertRaises(StockShortage), self.db.transaction():
            add_sale(self.db, ozon['listing_id'], date(2025, 12, 1), 2, 150000)
        self.assertEqual(report(self.db, self.filters), data)
