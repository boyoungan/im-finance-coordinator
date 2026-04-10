# Geumdong-i (금동이) — iM AI Financial Coordinator

## Overview
Hackathon project for iM Financial Group. "Geumdong-i" (금동이 = 금융 동반자, Financial Companion) is an agentic AI service that recommends integrated financial products across 6 group affiliates based on customer life stage (career start → marriage → home purchase → retirement).
Tagline: "여러 계열사, 딱 하나의 AI 금융 동반자"

## Tech Stack
- **Agent**: Claude tool use (direct Anthropic API, no framework)
- **Backend**: Python FastAPI
- **Frontend**: React + Vite + TypeScript + Tailwind CSS
- **State**: Zustand (if needed)


## Approach
Think before acting. Read existing files before writing code.
Be concise in output but thorough in reasoning.
Prefer editing over rewriting whole files.
Do not re-read files you have already read unless the file may have changed.
Test your code before declaring done.
No sycophantic openers or closing fluff.
Keep solutions simple and direct.
User instructions always override this file.

## Architecture (Orchestrator Pattern)
```
Customer Input
  → Orchestrator Agent (Claude tool use)
    → Customer Profile Analysis
    → iM Bank Products Tool (deposits, loans)
    → iM Life Insurance Tool (life, health, pension insurance)
    → iM Securities Tool (funds, pension savings, IRP)
    → iM Capital Tool (auto lease, installment)
    → Compliance Check Tool (suitability, mis-selling prevention)
    → Life Finance Simulator Tool (10~30yr scenario projection)
    → Portfolio Composition & Response Generation
  → Frontend Dashboard Output (+ Scenario Comparison Chart)
```

## Directory Structure
```
im-finance-coordinator/
├── CLAUDE.md
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI entrypoint
│   │   ├── config.py            # Settings, env vars
│   │   ├── agents/
│   │   │   ├── orchestrator.py  # Main orchestrator agent
│   │   │   └── prompts.py       # System prompts
│   │   ├── tools/
│   │   │   ├── bank.py          # iM Bank product lookup
│   │   │   ├── insurance.py     # iM Life insurance lookup
│   │   │   ├── securities.py    # iM Securities fund/pension lookup
│   │   │   ├── capital.py       # iM Capital lease/installment lookup
│   │   │   ├── compliance.py    # Suitability check, regulation compliance
│   │   │   └── simulator.py    # Life finance simulator (10~30yr projection)
│   │   ├── models/
│   │   │   ├── customer.py      # Customer profile model
│   │   │   └── product.py       # Financial product model
│   │   └── data/
│   │       ├── bank_products.json
│   │       ├── insurance_products.json
│   │       ├── securities_products.json
│   │       ├── capital_products.json
│   │       └── simulation_scenarios.json  # Pre-built demo scenarios
│   ├── tests/
│   ├── requirements.txt
│   └── .env
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Chat.tsx
│   │   │   ├── CustomerProfile.tsx
│   │   │   ├── PortfolioDashboard.tsx # Recommended portfolio view
│   │   │   ├── ScenarioComparison.tsx # Scenario A/B/C table + line chart
│   │   │   └── ProductCard.tsx        # Individual product card
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts
└── README.md
```

## iM Financial Group Affiliates (NO credit card company)
- **iM Bank**: Deposits, savings, loans (mortgage, personal, jeonse)
- **iM Life Insurance**: Whole life, pension, health, child insurance
- **iM Securities**: Funds, pension savings, IRP, brokerage
- **iM Capital**: Auto lease, installment finance, personal loans
- **iM Savings Bank**: High-rate deposits, micro loans
- **iM Asset Management**: Fund management

## Demo Scenarios (3 personas)
1. **Young Professional**: Age 26, salary 35M KRW → emergency savings + youth loan + small fund
2. **Newlywed**: Age 33, salary 50M KRW, home purchase in 2yr → mortgage sim + whole life insurance + short-term stable fund
3. **Pre-retiree**: Age 52, salary 70M KRW, child in college → pension savings + IRP + health insurance + stable allocation

## Coding Conventions
- Python: Type hints required, Pydantic models
- React: Functional components + TypeScript
- API: SSE streaming for real-time agent reasoning display
- Error handling: try-except on all tool calls, friendly error messages
- Korean comments OK, variable/function names in English

## Dev Commands
```bash
# Backend
cd backend && pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# Frontend
cd frontend && npm install
npm run dev  # localhost:5173
```

## API Endpoints
- `POST /api/chat` — Chat message (SSE streaming response)
- `GET /api/products/{affiliate}` — Product list by affiliate
- `POST /api/portfolio/simulate` — Portfolio simulation
- `POST /api/simulate/life` — Life finance simulation (scenario comparison)

## Life Finance Simulator
Killer feature. Not just "recommend products" but "show how your life changes with each decision."

### Agent Flow
```
Customer Input → Profile Analysis → Product Recommendation
  → "Shall I simulate?" → AI generates scenario branches
  → simulate_life_finance Tool called per scenario
  → Frontend renders: comparison table + line chart (Recharts)
  → "Which scenario appeals to you?"
```

### Tool: simulate_life_finance
```
Input:
  - current_assets: int (현재 자산)
  - annual_income: int (연소득)
  - monthly_savings: int (월 저축)
  - monthly_loan_payment: int (월 대출상환)
  - loan_balance: int (대출잔액)
  - property_value: int (부동산 가치, 0 if none)
  - assumptions: {investment_return: 0.05, inflation: 0.02, property_growth: 0.03}
  - projection_years: int (10~30)

Output:
  - yearly_data: [{year, assets, debt, net_worth, monthly_cashflow}]

Core logic (simple compound interest loop):
  for year in range(1, projection_years+1):
      assets += (monthly_savings * 12) * (1 + investment_return)
      debt -= annual_principal_repayment
      property = property_value * (1 + property_growth) ** year
      net_worth = assets - debt + property
```

## Constraints
- Mock data only (no real API integration)
- Demo purpose only, not actual financial advice
- Designed for on-premise deployment (network-separated env)
