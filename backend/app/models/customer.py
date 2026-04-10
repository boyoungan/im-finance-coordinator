from pydantic import BaseModel
from enum import Enum


class LifeStage(str, Enum):
    CAREER_START = "career_start"
    MARRIAGE = "marriage"
    HOME_PURCHASE = "home_purchase"
    RETIREMENT = "retirement"


class RiskTolerance(str, Enum):
    CONSERVATIVE = "conservative"
    MODERATE = "moderate"
    AGGRESSIVE = "aggressive"


class CustomerProfile(BaseModel):
    name: str
    age: int
    annual_income: int  # 만원 단위가 아닌 원 단위
    life_stage: LifeStage
    risk_tolerance: RiskTolerance = RiskTolerance.MODERATE
    has_dependents: bool = False
    monthly_savings: int = 0
    existing_loans: int = 0
    investment_experience: bool = False
    goals: list[str] = []
