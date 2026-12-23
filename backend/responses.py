from datetime import date
from typing import Literal

from pydantic import BaseModel


class Health(BaseModel):
    status: Literal['ok']


class Product(BaseModel):
    id: int
    sku: str
    name: str


class Marketplace(BaseModel):
    id: int
    code: str


class Listing(BaseModel):
    id: int
    product_id: int
    marketplace_id: int
    external_sku: str


class Catalog(BaseModel):
    products: list[Product]
    marketplaces: list[Marketplace]
    listings: list[Listing]


class Metrics(BaseModel):
    revenue_kopecks: int
    cogs_kopecks: int
    commission_kopecks: int
    logistics_kopecks: int
    advertising_kopecks: int
    expenses_kopecks: int
    profit_kopecks: int
    margin_percent: float | None


class ProductMetrics(Metrics):
    product_id: int
    product_name: str


class MarketplaceMetrics(Metrics):
    marketplace_id: int
    marketplace_code: str


class InventoryItem(BaseModel):
    product_id: int
    product_name: str
    quantity: int
    value_kopecks: int


class Report(BaseModel):
    totals: Metrics
    by_product: list[ProductMetrics]
    by_marketplace: list[MarketplaceMetrics]
    inventory: list[InventoryItem]
    inventory_quantity: int
    inventory_value_kopecks: int


class CreatedReceipt(BaseModel):
    id: int
    product_id: int
    effective_on: date
    quantity: int
    unit_cost_kopecks: int


class ReceiptRow(CreatedReceipt):
    product_name: str


class CreatedSale(BaseModel):
    id: int
    listing_id: int
    effective_on: date
    quantity: int
    unit_price_kopecks: int


class SaleRecord(CreatedSale):
    product_id: int
    product_name: str
    marketplace_id: int
    marketplace_code: str
    external_sku: str


class SaleRow(SaleRecord):
    detail_url: str


class Expense(BaseModel):
    kind: Literal['commission', 'logistics', 'advertising']
    amount_kopecks: int


class Allocation(BaseModel):
    lot_id: int
    effective_on: date
    quantity: int
    unit_cost_kopecks: int
    subtotal_kopecks: int


class SaleDetail(SaleRecord, Metrics):
    expenses: list[Expense]
    allocations: list[Allocation]
