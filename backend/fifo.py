from collections import deque


class StockShortage(ValueError):
    def __init__(self, product_id, effective_on, missing):
        super().__init__(f'Product {product_id} is short {missing} unit(s) on {effective_on}.')


def allocate(product_id, lots, sales):
    events = sorted((row['effective_on'], kind, row['id'], row['quantity'])
                    for kind, rows in enumerate((lots, sales)) for row in rows)
    stock = deque()
    allocations = []
    for effective_on, kind, record_id, quantity in events:
        if kind == 0:
            stock.append((record_id, quantity))
            continue
        while quantity:
            if not stock:
                raise StockShortage(product_id, effective_on, quantity)
            lot_id, available = stock.popleft()
            used = min(available, quantity)
            allocations.append((record_id, lot_id, used))
            quantity -= used
            if available > used:
                stock.appendleft((lot_id, available - used))
    return allocations, dict(stock)
