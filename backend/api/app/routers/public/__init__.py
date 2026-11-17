from fastapi import APIRouter

from . import catalog, leads, storefront

router = APIRouter()
router.include_router(catalog.router)
router.include_router(leads.router)
router.include_router(storefront.router)
