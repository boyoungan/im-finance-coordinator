# Backend 구현 히스토리

## 개요

금동이(iM AI 금융 코디네이터) 백엔드는 Python FastAPI 기반으로 구현되었다.
Claude tool use를 활용한 오케스트레이터 패턴으로, 고객 입력을 받아 4개 계열사 상품을 검색하고 적합성 검사 후 통합 포트폴리오를 SSE 스트리밍으로 응답한다.

---

## 1단계: 프로젝트 초기 설정

### 디렉토리 구조 생성

기존에 `backend/appdata/` 경로에 있던 Mock JSON 데이터 파일을 CLAUDE.md 명세 기준 `backend/app/data/`로 이동하고, 전체 패키지 구조를 생성했다.

```
backend/
├── app/
│   ├── __init__.py
│   ├── config.py
│   ├── agents/
│   │   ├── __init__.py
│   │   ├── orchestrator.py
│   │   └── prompts.py
│   ├── tools/
│   │   ├── __init__.py
│   │   ├── bank.py
│   │   ├── insurance.py
│   │   ├── securities.py
│   │   ├── capital.py
│   │   └── compliance.py
│   ├── models/
│   │   ├── __init__.py
│   │   ├── customer.py
│   │   └── product.py
│   └── data/
│       ├── bank_products.json      (6개 상품)
│       ├── insurance_products.json  (5개 상품)
│       ├── securities_products.json (6개 상품)
│       └── capital_products.json    (3개 상품)
├── requirements.txt
└── .env
```

### 환경설정 (`app/config.py`)

`pydantic-settings`의 `BaseSettings`를 사용하여 `.env` 파일에서 환경변수를 로드한다.
`@lru_cache`로 Settings 인스턴스를 싱글턴으로 관리한다.

주요 설정값:
- `ANTHROPIC_API_KEY` — Claude API 키
- `MODEL_NAME` — 사용 모델 (기본: `claude-sonnet-4-20250514`)
- `CORS_ORIGINS` — 프론트엔드 허용 출처 (기본: `http://localhost:5173`)

### 의존성 (`requirements.txt`)

```
fastapi==0.115.6
uvicorn[standard]==0.34.0
anthropic==0.52.0
pydantic==2.11.1
pydantic-settings==2.8.1
python-dotenv==1.1.0
```

---

## 2단계: Pydantic 모델 정의

### 고객 프로필 (`app/models/customer.py`)

- **LifeStage** (str Enum): `career_start`, `marriage`, `home_purchase`, `retirement`
- **RiskTolerance** (str Enum): `conservative`, `moderate`, `aggressive`
- **CustomerProfile** (BaseModel):
  - `name`, `age`, `annual_income` (원 단위), `life_stage`, `risk_tolerance`
  - 선택 필드: `has_dependents`, `monthly_savings`, `existing_loans`, `investment_experience`, `goals`

### 금융 상품 (`app/models/product.py`)

- **Product** — 계열사 통합 상품 모델
  - 공통 필드: `id`, `affiliate`, `affiliate_kr`, `category`, `name`, `name_kr`, `description`, `features`, `target_life_stage`, `risk_level`
  - `details: dict` — 상품 유형마다 다른 필드(금리, 보험료, 기대수익률 등)를 유연하게 저장
- **ProductRecommendation** — 개별 추천 결과 (상품 + 추천 이유 + 우선순위)
- **PortfolioRecommendation** — 전체 포트폴리오 추천 (요약 + 추천 목록 + 위험 평가 + 적합성 노트)

**설계 판단**: 4개 계열사 상품의 JSON 스키마가 모두 다르므로(예적금의 `interest_rate` vs 대출의 `interest_rate_min/max` vs 보험의 `monthly_premium_example`), 공통 필드 외 나머지를 `details` dict에 넣는 유연한 구조를 채택했다.

---

## 3단계: Tool 함수 구현

4개 계열사 상품 검색 Tool과 1개 적합성 검사 Tool, 총 5개를 구현했다.

### 공통 패턴

모든 상품 검색 Tool은 동일한 구조를 따른다:
1. JSON 파일에서 데이터 로드 (`_load()` — 모듈 레벨 캐시)
2. 파라미터 기반 필터링 (category, life_stage, age 등)
3. JSON dict → `Product` Pydantic 모델로 변환 (공통 필드 분리, 나머지는 `details`)
4. 필터링된 `list[Product]` 반환

### 개별 Tool

#### `app/tools/bank.py` — iM뱅크

- 함수: `search_bank_products(category, life_stage, max_interest_rate, min_interest_rate, age)`
- 대상 상품: 청년도약적금, 자유적금, 정기예금, 주택담보대출, 직장인 신용대출, 전세자금대출 (6종)
- 특이사항: 예적금은 `interest_rate` 단일값, 대출은 `interest_rate_min/max` 범위값으로 금리 필터 로직이 분기됨

#### `app/tools/insurance.py` — iM라이프생명

- 함수: `search_insurance_products(category, life_stage, age, max_premium)`
- 대상 상품: 종신보험, 연금보험, 건강보험, 자녀보험, 변액연금보험 (5종)
- 특이사항: `max_premium` 파라미터로 월 보험료 상한 필터 가능

#### `app/tools/securities.py` — iM증권

- 함수: `search_securities_products(category, life_stage, risk_level, min_investment)`
- 대상 상품: 코리아그로스 주식펀드, 밸런스드 혼합펀드, 안정형 채권펀드, 연금저축펀드, IRP, TDF 2045 (6종)
- 특이사항: `risk_level` 필터로 위험등급별 검색 가능

#### `app/tools/capital.py` — iM캐피탈

- 함수: `search_capital_products(category, life_stage, age)`
- 대상 상품: 오토리스, 오토할부, 개인신용대출 (3종)

#### `app/tools/compliance.py` — 적합성 검사

- 함수: `check_suitability(customer: CustomerProfile, products: list[Product]) -> dict`
- 5가지 검사 수행:
  1. **위험등급 적합성**: 고객 투자성향에 따라 허용 위험등급 매핑 (conservative→very_low/low, moderate→+medium, aggressive→+high)
  2. **연령 적합성**: 상품의 `min_age`/`max_age` 범위 확인
  3. **DSR 간이 체크**: 대출 상품에 대해 기존 대출 비율이 40% 초과 시 거부
  4. **고령자 보호**: 65세 이상 고객의 중위험 이상 상품에 대해 설명의무 경고
  5. **보험료 적정성**: 월 보험료 * 12가 연소득의 10% 초과 시 경고
- 반환값: `approved_product_ids`, `rejected`, `warnings`, `disclaimer`

---

## 4단계: 오케스트레이터 에이전트

### 시스템 프롬프트 (`app/agents/prompts.py`)

- 금동이의 역할, 행동 원칙, 응답 스타일, 제약 정의
- Claude tool use에 제공할 5개 도구 정의 (`TOOL_DEFINITIONS`):
  - `search_bank_products` — category(savings/deposit/loan), life_stage, age
  - `search_insurance_products` — category(whole_life/pension/health/child/variable_pension), life_stage, age, max_premium
  - `search_securities_products` — category(fund/pension_savings/irp), life_stage, risk_level
  - `search_capital_products` — category(auto_lease/auto_installment/personal_loan), life_stage, age
  - `check_compliance` — customer_age, annual_income, risk_tolerance, existing_loans, product_ids (required 필드 포함)

### 오케스트레이터 (`app/agents/orchestrator.py`)

핵심 구조: **Claude tool use 루프 + SSE 스트리밍**

#### `_execute_tool(name, input_data) -> str`

Claude가 반환한 tool_use 블록의 `name`과 `input`을 받아 실제 Python 함수를 호출하고, 결과를 JSON 문자열로 반환하는 디스패처.

- 4개 상품 검색 Tool: `**input_data`로 직접 위임, `Product.model_dump()` 리스트를 JSON 직렬화
- `check_compliance`: 모든 상품을 로드 후 `product_ids`로 필터링, `CustomerProfile` 생성, `check_suitability()` 호출
- 모든 호출을 `try-except`로 감싸서 에러 시 `{"error": ...}` JSON 반환

#### `chat_stream(messages, conversation_history) -> AsyncGenerator[str, None]`

SSE 형식으로 응답을 스트리밍하는 비동기 제너레이터.

**실행 흐름:**
1. Anthropic 클라이언트 초기화 (동기 클라이언트 사용)
2. 대화 히스토리 + 새 메시지로 `all_messages` 구성
3. **While 루프** — Claude가 tool 호출을 멈출 때까지 반복:
   - `client.messages.create()` 호출 (system prompt + tools + messages)
   - text 블록 → `event: text` SSE 이벤트로 yield
   - tool_use 블록이 없으면 루프 종료
   - tool_use 블록이 있으면:
     - assistant 메시지를 히스토리에 추가
     - 각 tool 호출마다 `event: tool_call` → 실행 → `event: tool_result` yield
     - tool 결과를 `tool_result` 형태로 user 메시지에 추가
4. `event: done` yield

**SSE 이벤트 타입:**
- `event: text` — AI 텍스트 응답 (`{text: "..."}`)
- `event: tool_call` — 도구 호출 시작 (`{tool: "...", input: {...}}`)
- `event: tool_result` — 도구 결과 반환 (`{tool: "...", result: [...]}`)
- `event: done` — 응답 완료 (`{status: "complete"}`)

---

## 5단계: FastAPI 엔드포인트 (`app/main.py`)

### 요청 모델

- **ChatRequest**: `message: str`, `conversation_history: list[dict]`
- **PortfolioSimRequest**: `age: int`, `annual_income: int`, `life_stage: str`, `risk_tolerance: str`

### 엔드포인트

| Method | Path | 설명 |
|--------|------|------|
| `POST` | `/api/chat` | SSE 스트리밍 채팅. `ChatRequest`를 받아 `chat_stream()` AsyncGenerator를 `StreamingResponse`로 반환. `Cache-Control: no-cache`, `X-Accel-Buffering: no` 헤더 포함 |
| `GET` | `/api/products/{affiliate}` | 계열사별 전체 상품 목록. affiliate 키: `bank`, `insurance`, `securities`, `capital` |
| `POST` | `/api/portfolio/simulate` | Claude 없이 룰 기반 간이 포트폴리오 시뮬레이션. life_stage + age로 4개 계열사 상품 필터링 후 반환 |
| `GET` | `/api/health` | 헬스체크 |

### 미들웨어

- CORS: `http://localhost:5173` 허용 (Vite 개발 서버)

---

## 검증 결과

- `python -c "from app.main import app"` — FastAPI 앱 정상 로드
- 4개 계열사 상품 검색 함수 정상 동작 확인 (필터링 포함)
- 적합성 검사: conservative 투자성향 26세 고객 기준으로 증권 6개 상품 중 2개 승인, 4개 거부 확인

---

## 실행 방법

```bash
cd backend
pip install -r requirements.txt

# .env 파일에 ANTHROPIC_API_KEY 설정
uvicorn app.main:app --reload --port 8000
```
