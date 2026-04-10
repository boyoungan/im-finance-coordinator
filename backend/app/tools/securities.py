import json
from pathlib import Path
from app.models.product import Product

DATA_PATH = Path(__file__).parent.parent / "data" / "securities_products.json"
_cache: list[dict] | None = None


def _load() -> tuple[dict, list[dict]]:
    global _cache
    if _cache is None:
        raw = json.loads(DATA_PATH.read_text(encoding="utf-8"))
        _cache = raw["products"]
    raw = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    return raw, _cache


def search_securities_products(
    category: str | None = None,
    life_stage: str | None = None,
    risk_level: str | None = None,
    min_investment: int | None = None,
) -> list[Product]:
    """iM증권 펀드/연금저축/IRP 상품 검색"""
    raw, products = _load()
    affiliate = raw["affiliate"]
    affiliate_kr = raw["affiliate_kr"]
    results: list[Product] = []

    for p in products:
        if category and p.get("category") != category:
            continue
        if life_stage and life_stage not in p.get("target_life_stage", []):
            continue
        if risk_level and p.get("risk_level") != risk_level:
            continue
        if min_investment is not None and p.get("min_investment", 0) > min_investment:
            continue

        common_keys = {"id", "category", "name", "name_kr", "description", "features", "target_life_stage", "risk_level"}
        details = {k: v for k, v in p.items() if k not in common_keys}

        results.append(Product(
            id=p["id"],
            affiliate=affiliate,
            affiliate_kr=affiliate_kr,
            category=p["category"],
            name=p["name"],
            name_kr=p["name_kr"],
            description=p["description"],
            features=p.get("features", []),
            target_life_stage=p.get("target_life_stage", []),
            risk_level=p.get("risk_level", "medium"),
            details=details,
        ))

    return results
