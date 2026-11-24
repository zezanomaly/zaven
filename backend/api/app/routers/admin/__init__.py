from fastapi import APIRouter

from . import catalog, inventory, ops, pages, people, storefront

router = APIRouter(prefix="/admin/v1")
for module in (catalog, inventory, people, ops, storefront, pages):
    router.include_router(module.router)
