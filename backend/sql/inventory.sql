WITH used AS (
    SELECT a.lot_id, sum(a.quantity) AS quantity
    FROM fifo_allocation a JOIN sale s ON s.id = a.sale_id
    WHERE s.effective_on <= %(end)s GROUP BY a.lot_id
), balance AS (
    SELECT r.product_id, r.quantity - coalesce(u.quantity,0) AS remaining, r.unit_cost_kopecks
    FROM receipt_lot r LEFT JOIN used u ON u.lot_id = r.id WHERE r.effective_on <= %(end)s
)
SELECT p.id AS product_id, p.name AS product_name, coalesce(sum(b.remaining),0) AS quantity,
       coalesce(sum(b.remaining::numeric * b.unit_cost_kopecks),0) AS value_kopecks
FROM product p LEFT JOIN balance b ON b.product_id = p.id
WHERE %(product_id)s::bigint IS NULL OR p.id = %(product_id)s
GROUP BY p.id ORDER BY p.id
