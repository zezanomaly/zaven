from fastapi import APIRouter

from . import catalog, leads, orders, pages, storefront, webhooks_brevo

router = APIRouter()
router.include_router(catalog.router)
router.include_router(leads.router)
router.include_router(orders.router)
router.include_router(storefront.router)
router.include_router(pages.router)
router.include_router(webhooks_brevo.router)
