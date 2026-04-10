from app.models.customer import CustomerProfile, RiskTolerance
from app.models.product import Product


def check_suitability(customer: CustomerProfile, products: list[Product]) -> dict:
    """고객 적합성 검사 및 불완전판매 방지 체크"""
    warnings: list[str] = []
    approved: list[str] = []
    rejected: list[str] = []

    risk_map = {
        RiskTolerance.CONSERVATIVE: {"very_low", "low"},
        RiskTolerance.MODERATE: {"very_low", "low", "medium"},
        RiskTolerance.AGGRESSIVE: {"very_low", "low", "medium", "high"},
    }
    allowed_risks = risk_map[customer.risk_tolerance]

    for p in products:
        issues: list[str] = []

        # 1. 위험등급 적합성
        if p.risk_level not in allowed_risks:
            issues.append(
                f"고객 투자성향({customer.risk_tolerance.value})에 비해 "
                f"상품 위험등급({p.risk_level})이 높습니다."
            )

        # 2. 연령 적합성
        min_age = p.details.get("min_age")
        max_age = p.details.get("max_age")
        if min_age is not None and customer.age < min_age:
            issues.append(f"최소 가입 연령({min_age}세) 미만입니다.")
        if max_age is not None and customer.age > max_age:
            issues.append(f"최대 가입 연령({max_age}세)을 초과했습니다.")

        # 3. 대출 관련 DSR 간이 체크
        if p.category == "loan":
            existing_ratio = (customer.existing_loans / customer.annual_income * 100) if customer.annual_income > 0 else 0
            if existing_ratio > 40:
                issues.append(f"기존 대출 비율({existing_ratio:.0f}%)이 DSR 40% 기준을 초과합니다.")

        # 4. 고령자 투자 상품 주의
        if customer.age >= 65 and p.risk_level in ("medium", "high"):
            warnings.append(f"[{p.name_kr}] 고령 투자자 보호 — 충분한 설명의무가 요구됩니다.")

        # 5. 소득 대비 보험료 적정성
        premium = p.details.get("monthly_premium_example")
        if premium and customer.annual_income > 0:
            annual_premium = premium * 12
            ratio = annual_premium / customer.annual_income * 100
            if ratio > 10:
                warnings.append(
                    f"[{p.name_kr}] 보험료가 연소득의 {ratio:.1f}%로 과다할 수 있습니다."
                )

        if issues:
            rejected.append(f"[{p.name_kr}] " + " / ".join(issues))
        else:
            approved.append(p.id)

    return {
        "approved_product_ids": approved,
        "rejected": rejected,
        "warnings": warnings,
        "disclaimer": "본 결과는 참고용이며, 실제 가입 시 별도의 적합성 평가가 필요합니다.",
    }
