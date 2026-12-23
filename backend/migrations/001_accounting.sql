CREATE TABLE product (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sku text NOT NULL UNIQUE,
    name text NOT NULL
);
CREATE TABLE marketplace (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code text NOT NULL UNIQUE
);
CREATE TABLE listing (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_id bigint NOT NULL REFERENCES product,
    marketplace_id bigint NOT NULL REFERENCES marketplace,
    external_sku text NOT NULL,
    UNIQUE (marketplace_id, external_sku)
);
CREATE TABLE receipt_lot (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    product_id bigint NOT NULL REFERENCES product,
    effective_on date NOT NULL,
    quantity integer NOT NULL CHECK (quantity > 0),
    unit_cost_kopecks bigint NOT NULL CHECK (unit_cost_kopecks >= 0)
);
CREATE TABLE sale (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    listing_id bigint NOT NULL REFERENCES listing,
    effective_on date NOT NULL,
    quantity integer NOT NULL CHECK (quantity > 0),
    unit_price_kopecks bigint NOT NULL CHECK (unit_price_kopecks >= 0)
);
CREATE TABLE financial_operation (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    sale_id bigint NOT NULL REFERENCES sale,
    kind text NOT NULL CHECK (kind IN ('commission', 'logistics', 'advertising')),
    amount_kopecks bigint NOT NULL CHECK (amount_kopecks >= 0),
    UNIQUE (sale_id, kind)
);
CREATE TABLE fifo_allocation (
    sale_id bigint NOT NULL REFERENCES sale,
    lot_id bigint NOT NULL REFERENCES receipt_lot,
    quantity integer NOT NULL CHECK (quantity > 0),
    PRIMARY KEY (sale_id, lot_id)
);
CREATE INDEX receipt_history ON receipt_lot(product_id, effective_on, id);
CREATE INDEX sale_history ON sale(listing_id, effective_on, id);
CREATE INDEX lot_allocations ON fifo_allocation(lot_id);
CREATE TABLE applied_seed (name text PRIMARY KEY);
