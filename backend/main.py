from datetime import date
from typing import Annotated

from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from . import reports, responses
from .db import connect
from .fifo import StockShortage
from .operations import NotFound, add_receipt, add_sale

app = FastAPI(title="EXPIM Marketplace Analytics")
Money = Annotated[int, Field(strict=True, ge=0, le=9_007_199_254_740_991)]
Identifier = Annotated[int, Field(strict=True, gt=0, le=2**63 - 1)]


class Operation(BaseModel):
    model_config = ConfigDict(extra='forbid')
    effective_on: date
    quantity: Annotated[int, Field(strict=True, gt=0, le=2**31 - 1)]


class Receipt(Operation):
    product_id: Identifier
    unit_cost_kopecks: Money


class Fees(BaseModel):
    model_config = ConfigDict(extra='forbid')
    commission: Money = 0
    logistics: Money = 0
    advertising: Money = 0


class Sale(Operation):
    listing_id: Identifier
    unit_price_kopecks: Money
    fees: Fees = Field(default_factory=Fees)


def filters(start: Annotated[date, Query(alias='from')] = date.min,
            end: Annotated[date, Query(alias='to')] = date.max,
            product_id: Annotated[int | None, Query(gt=0, le=2**63 - 1)] = None,
            marketplace_id: Annotated[int | None, Query(gt=0, le=2**63 - 1)] = None):
    if start > end:
        raise HTTPException(422, 'from must not be later than to.')
    return dict(start=start, end=end, product_id=product_id, marketplace_id=marketplace_id)


Filters = Annotated[dict, Depends(filters)]


def snapshot():
    with connect() as db:
        db.execute('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY')
        yield db


ReadDB = Annotated[object, Depends(snapshot)]


@app.exception_handler(NotFound)
def not_found(request: Request, error: NotFound):
    return JSONResponse({'detail': str(error)}, status_code=404)


@app.exception_handler(StockShortage)
def insufficient_stock(request: Request, error: StockShortage):
    return JSONResponse({'detail': str(error)}, status_code=409)


@app.get('/api/health', response_model=responses.Health)
def health():
    return {'status': 'ok'}


@app.get('/api/catalog', response_model=responses.Catalog)
def catalog(db: ReadDB):
    return reports.catalog(db)


@app.get('/api/report', response_model=responses.Report)
def report(db: ReadDB, selected: Filters):
    return reports.report(db, selected)


@app.get('/api/receipts', response_model=list[responses.ReceiptRow])
def receipts(db: ReadDB, selected: Filters):
    return reports.receipts(db, selected)


@app.get('/api/sales', response_model=list[responses.SaleRow])
def sales(db: ReadDB, selected: Filters):
    return reports.sales(db, selected)


@app.get('/api/sales/{sale_id}', response_model=responses.SaleDetail)
def sale(sale_id: int, db: ReadDB):
    return reports.sale_detail(db, sale_id)


@app.post('/api/receipts', status_code=201, response_model=responses.CreatedReceipt)
def create_receipt(body: Receipt):
    with connect() as db:
        return add_receipt(db, **body.model_dump())


@app.post('/api/sales', status_code=201, response_model=responses.CreatedSale)
def create_sale(body: Sale):
    with connect() as db:
        return add_sale(db, **body.model_dump())
