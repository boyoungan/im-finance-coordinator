import json
from pathlib import Path
from app.models.product import Product

DATA_PATH = Path(__file__).parent.parent / "data" / "bank_products.json"
_cache: list[dict] | None = None


def _load() -> tuple[dict, list[dict]]:
    global _cache
    if _cache is None:
        raw = json.loads(DATA_PATH.read_text(encoding="utf-8"))
        _cache = raw["products"]
    raw = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    return raw, _cache


def search_bank_products(
    category: str | None = None,
    life_stage: str | None = None,
    max_interest_rate: float | None = None,
    min_interest_rate: float | None = None,
    age: int | None = None,
) -> list[Product]:
    """iM뱅크 상품 검색 (예적금, 대출)"""
    raw, products = _load()
    affiliate = raw["affiliate"]
    affiliate_kr = raw["affiliate_kr"]
    results: list[Product] = []

    for p in products:
        if category and p.get("category") != category:
            continue
        if life_stage and life_stage not in p.get("target_life_stage", []):
            continue
        if age is not None:
            if p.get("min_age") is not None and age < p["min_age"]:
                continue
            if p.get("max_age") is not None and age > p["max_age"]:
                continue

        # 금리 필터 (예적금은 interest_rate, 대출은 interest_rate_min/max)
        rate = p.get("interest_rate")
        rate_min = p.get("interest_rate_min")
        if min_interest_rate and rate and rate < min_interest_rate:
            continue
        if max_interest_rate and rate and rate > max_interest_rate:
            continue

        # Product 모델로 변환 — 공통 필드 외 나머지는 details에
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
            risk_level=p.get("risk_level", "low"),
            details=details,
        ))

    return results
