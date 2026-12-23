WITH filtered AS (
    SELECT s.*, l.product_id, l.marketplace_id
    FROM sale s JOIN listing l ON l.id = s.listing_id
    WHERE s.effective_on BETWEEN %(start)s AND %(end)s
      AND (%(product_id)s::bigint IS NULL OR l.product_id = %(product_id)s)
      AND (%(marketplace_id)s::bigint IS NULL OR l.marketplace_id = %(marketplace_id)s)
), costs AS (
    SELECT a.sale_id, sum(a.quantity::numeric * r.unit_cost_kopecks) AS cogs
    FROM filtered s JOIN fifo_allocation a ON a.sale_id = s.id
    JOIN receipt_lot r ON r.id = a.lot_id GROUP BY a.sale_id
), fees AS (
    SELECT f.sale_id,
           sum(f.amount_kopecks) FILTER (WHERE f.kind = 'commission') AS commission,
           sum(f.amount_kopecks) FILTER (WHERE f.kind = 'logistics') AS logistics,
           sum(f.amount_kopecks) FILTER (WHERE f.kind = 'advertising') AS advertising
    FROM filtered s JOIN financial_operation f ON f.sale_id = s.id GROUP BY f.sale_id
)
SELECT p.id AS product_id, p.name AS product_name, m.id AS marketplace_id, m.code AS marketplace_code,
       sum(s.quantity::numeric * s.unit_price_kopecks) AS revenue_kopecks,
       sum(c.cogs) AS cogs_kopecks,
       coalesce(sum(f.commission),0) AS commission_kopecks,
       coalesce(sum(f.logistics),0) AS logistics_kopecks,
       coalesce(sum(f.advertising),0) AS advertising_kopecks
FROM filtered s JOIN costs c ON c.sale_id = s.id LEFT JOIN fees f ON f.sale_id = s.id
JOIN product p ON p.id = s.product_id JOIN marketplace m ON m.id = s.marketplace_id
GROUP BY p.id, m.id ORDER BY p.id, m.id
