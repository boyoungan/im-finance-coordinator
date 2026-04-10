import json
from pathlib import Path
from pydantic import BaseModel

DATA_PATH = Path(__file__).parent.parent / "data" / "simulation_scenarios.json"


class SimulationInput(BaseModel):
    """생애 재무 시뮬레이션 입력"""
    current_assets: int  # 현재 자산
    annual_income: int  # 연소득
    monthly_savings: int  # 월 저축
    monthly_loan_payment: int  # 월 대출상환
    loan_balance: int  # 대출잔액
    property_value: int = 0  # 부동산 가치
    investment_return: float = 0.05  # 투자수익률
    inflation: float = 0.02  # 물가상승률
    property_growth: float = 0.03  # 부동산상승률
    projection_years: int = 10  # 시뮬레이션 기간 (10~30)


class YearlyData(BaseModel):
    year: int
    assets: int
    debt: int
    net_worth: int
    monthly_cashflow: int


def simulate_life_finance(
    current_assets: int,
    annual_income: int,
    monthly_savings: int,
    monthly_loan_payment: int = 0,
    loan_balance: int = 0,
    property_value: int = 0,
    investment_return: float = 0.05,
    inflation: float = 0.02,
    property_growth: float = 0.03,
    projection_years: int = 10,
) -> list[dict]:
    """생애 재무 시뮬레이션 — 연도별 복리 계산 루프

    Returns:
        [{year, assets, debt, net_worth, monthly_cashflow}] 배열
    """
    # 시뮬레이션 기간 제한
    projection_years = max(1, min(projection_years, 30))

    assets = float(current_assets)
    debt = float(loan_balance)
    yearly_data: list[dict] = []

    # 대출 상환 기간 추정 (월 상환액 기준)
    annual_loan_payment = monthly_loan_payment * 12

    for year in range(1, projection_years + 1):
        # 자산: 기존 자산에 수익률 적용 + 연간 저축
        annual_savings = monthly_savings * 12
        assets = assets * (1 + investment_return) + annual_savings

        # 대출: 연간 상환액만큼 감소 (0 이하로 내려가지 않음)
        if debt > 0 and annual_loan_payment > 0:
            debt = max(0, debt - annual_loan_payment)

        # 부동산 가치: 복리 상승
        property_val = property_value * (1 + property_growth) ** year if property_value > 0 else 0

        # 순자산
        net_worth = int(assets) - int(debt) + int(property_val)

        # 월 현금흐름: (연소득/12) - 월저축 - 월대출상환 (소비 가능 금액)
        monthly_cashflow = int(annual_income / 12) - monthly_savings - (monthly_loan_payment if debt > 0 else 0)

        yearly_data.append({
            "year": year,
            "assets": int(assets),
            "debt": int(debt),
            "net_worth": net_worth,
            "monthly_cashflow": monthly_cashflow,
        })

    return yearly_data


def get_demo_scenarios() -> list[dict]:
    """데모 시나리오 데이터 로드"""
    raw = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    return raw["scenarios"]
