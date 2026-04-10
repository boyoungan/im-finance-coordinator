import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from app.config import get_settings

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s - %(message)s",
    datefmt="%H:%M:%S",
)
from app.agents.orchestrator import chat_stream
from app.tools.bank import search_bank_products
from app.tools.insurance import search_insurance_products
from app.tools.securities import search_securities_products
from app.tools.capital import search_capital_products
from app.tools.simulator import simulate_life_finance, SimulationInput

settings = get_settings()

app = FastAPI(title=settings.app_title)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatRequest(BaseModel):
    message: str
    conversation_history: list[dict] = []


class PortfolioSimRequest(BaseModel):
    age: int
    annual_income: int
    life_stage: str
    risk_tolerance: str = "moderate"


@app.post("/api/chat")
async def chat(request: ChatRequest):
    """SSE 스트리밍 채팅 엔드포인트"""
    messages = [{"role": "user", "content": request.message}]
    return StreamingResponse(
        chat_stream(messages, request.conversation_history),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/api/products/{affiliate}")
async def get_products(affiliate: str):
    """계열사별 상품 목록"""
    tool_map = {
        "bank": search_bank_products,
        "insurance": search_insurance_products,
        "securities": search_securities_products,
        "capital": search_capital_products,
    }
    fn = tool_map.get(affiliate)
    if fn is None:
        return {"error": f"Unknown affiliate: {affiliate}. Use: {list(tool_map.keys())}"}
    products = fn()
    return {"affiliate": affiliate, "products": [p.model_dump() for p in products]}


@app.post("/api/portfolio/simulate")
async def simulate_portfolio(request: PortfolioSimRequest):
    """간이 포트폴리오 시뮬레이션 (Claude 없이 룰 기반)"""
    life_stage = request.life_stage
    age = request.age

    bank = search_bank_products(life_stage=life_stage, age=age)
    insurance = search_insurance_products(life_stage=life_stage, age=age)
    securities = search_securities_products(life_stage=life_stage)
    capital = search_capital_products(life_stage=life_stage, age=age)

    all_products = bank + insurance + securities + capital
    return {
        "life_stage": life_stage,
        "total_products": len(all_products),
        "products": [p.model_dump() for p in all_products],
    }


@app.post("/api/simulate/life")
async def simulate_life(request: SimulationInput):
    """생애 재무 시뮬레이션"""
    result = simulate_life_finance(
        current_assets=request.current_assets,
        annual_income=request.annual_income,
        monthly_savings=request.monthly_savings,
        monthly_loan_payment=request.monthly_loan_payment,
        loan_balance=request.loan_balance,
        property_value=request.property_value,
        investment_return=request.investment_return,
        inflation=request.inflation,
        property_growth=request.property_growth,
        projection_years=request.projection_years,
    )
    return {"projection": result}


@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "금동이 API"}
