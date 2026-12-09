from fastapi import APIRouter

from . import catalog, inventory, marketing, ops, orders, pages, people, storefront

router = APIRouter(prefix="/admin/v1")
for module in (catalog, inventory, marketing, orders, people, ops, storefront, pages):
    router.include_router(module.router)
