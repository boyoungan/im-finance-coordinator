from pydantic import BaseModel


class Product(BaseModel):
    """계열사 금융 상품 통합 모델"""
    id: str
    affiliate: str
    affiliate_kr: str
    category: str
    name: str
    name_kr: str
    description: str
    features: list[str] = []
    target_life_stage: list[str] = []
    risk_level: str = "medium"
    # 유연한 추가 속성 (상품 유형마다 다른 필드)
    details: dict = {}


class ProductRecommendation(BaseModel):
    """오케스트레이터가 반환하는 추천 결과"""
    product: Product
    reason: str
    priority: int = 0  # 낮을수록 우선


class PortfolioRecommendation(BaseModel):
    """전체 포트폴리오 추천"""
    summary: str
    recommendations: list[ProductRecommendation] = []
    risk_assessment: str = ""
    compliance_notes: list[str] = []
