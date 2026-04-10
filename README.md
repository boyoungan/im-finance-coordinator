# 금동이 (Geumdong-i) — iM AI 금융 코디네이터

> **"여러 계열사, 딱 하나의 AI 금융 동반자"**
> iM금융그룹 6개 계열사 상품을 통합 추천하는 AI 에이전트 서비스

iM Bank 해커톤 프로젝트. 고객의 생애주기(사회초년생 → 결혼 → 내집마련 → 은퇴준비)에 맞는 최적의 금융 포트폴리오를 AI가 설계하고, 향후 30년 자산 변화를 시뮬레이션합니다.

---

## 주요 기능

### AI 오케스트레이터
- Claude tool use 기반 멀티 스텝 추론
- 고객 프로필 분석 → 계열사별 상품 검색 → 적합성 검사 → 포트폴리오 구성
- SSE 스트리밍으로 추론 과정 실시간 표시

### 6개 계열사 통합 상품 추천
| 계열사 | 상품 유형 |
|--------|-----------|
| iM뱅크 | 예·적금, 주택담보대출, 전세자금대출, 신용대출 |
| iM라이프생명 | 종신보험, 연금보험, 건강보험, 자녀보험 |
| iM증권 | 주식펀드, 채권펀드, 연금저축, IRP, TDF |
| iM캐피탈 | 오토리스, 오토할부, 개인신용대출 |
| iM저축은행 | 고금리 예금, 소액대출 |
| iM자산운용 | 펀드 운용 |

### 적합성 검사 (Compliance)
- 투자성향 등급별 상품 차단 (보수형 고객 → 고위험 상품 제한)
- 연령 적합성 자동 검증
- DSR 40% 기준 대출 적합성 체크
- 65세 이상 고령자 보호 경고
- 소득 대비 보험료 적정성 경고

### 생애 재무 시뮬레이션
- 최대 30년 연도별 자산/부채/순자산 복리 계산
- 시나리오 A/B/C 비교 차트 (Recharts 라인차트)
- 시나리오별 토글 선택 및 지표 전환 (순자산 / 총자산 / 부채 / 월현금흐름)

### 데모 시나리오 (3 페르소나)
- **사회초년생** — 26세, 연봉 3,500만원, 비상금 + 소액 투자 시작
- **신혼부부** — 33세, 연봉 5,000만원, 2년 내 내집마련 목표
- **은퇴준비** — 52세, 연봉 7,000만원, 연금 + IRP + 건강보험 설계

---

## 기술 스택

| 구분 | 기술 |
|------|------|
| AI Agent | Claude claude-sonnet-4-6 (Anthropic API, tool use) |
| Backend | Python 3.11+, FastAPI, Pydantic v2 |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS |
| 차트 | Recharts |
| LLM Fallback | Ollama (로컬 LLM, OpenAI 호환 API) |

---

## 아키텍처

```
고객 입력
  └─ POST /api/chat (SSE 스트리밍)
       └─ Orchestrator Agent (Claude tool use)
            ├─ search_bank_products
            ├─ search_insurance_products
            ├─ search_securities_products
            ├─ search_capital_products
            ├─ check_compliance        ← 적합성 검사
            └─ simulate_life_finance   ← 생애 재무 시뮬레이션
```

```
im-finance-coordinator/
├── backend/
│   └── app/
│       ├── agents/
│       │   ├── orchestrator.py   # Claude tool use 오케스트레이터
│       │   └── prompts.py        # 시스템 프롬프트 + 도구 정의
│       ├── tools/
│       │   ├── bank.py           # iM뱅크 상품 검색
│       │   ├── insurance.py      # iM라이프생명 보험 검색
│       │   ├── securities.py     # iM증권 펀드/연금 검색
│       │   ├── capital.py        # iM캐피탈 상품 검색
│       │   ├── compliance.py     # 적합성 검사
│       │   └── simulator.py      # 생애 재무 시뮬레이터
│       ├── models/               # Pydantic 모델
│       ├── data/                 # 상품 JSON 데이터 (목업)
│       └── main.py               # FastAPI 엔드포인트
└── frontend/
    └── src/
        ├── components/
        │   ├── Chat.tsx              # SSE 스트리밍 채팅
        │   ├── PortfolioDashboard.tsx
        │   ├── ScenarioComparison.tsx # 시뮬레이션 비교 차트
        │   └── ToolCallDisplay.tsx   # 도구 호출 진행 표시
        ├── App.tsx
        └── types.ts
```

---

## 시작하기

### 사전 요구사항
- Python 3.11+
- Node.js 18+
- Anthropic API 키

### 백엔드 실행

```bash
cd backend

# 의존성 설치
pip install -r requirements.txt

# 환경 변수 설정
cp .env.example .env
# .env 파일에 ANTHROPIC_API_KEY 입력

# 서버 실행
uvicorn app.main:app --reload --port 8000
```

### 프론트엔드 실행

```bash
cd frontend

npm install
npm run dev   # http://localhost:5173
```

### 환경 변수 (`backend/.env`)

```env
ANTHROPIC_API_KEY=sk-ant-...

# 로컬 LLM 사용 시 (선택)
LLM_PROVIDER=ollama
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=gemma3:4b
```

---

## API 엔드포인트

| Method | Path | 설명 |
|--------|------|------|
| POST | `/api/chat` | 채팅 (SSE 스트리밍) |
| GET | `/api/products/{affiliate}` | 계열사별 상품 목록 |
| POST | `/api/portfolio/simulate` | 룰 기반 포트폴리오 시뮬레이션 |
| POST | `/api/simulate/life` | 생애 재무 시뮬레이션 |
| GET | `/api/health` | 헬스체크 |

---

## 주의사항

- 본 서비스는 **데모 목적**이며 실제 금융 상담이 아닙니다.
- 모든 상품 데이터는 목업(Mock)입니다.
- 실제 투자 결정 시 전문가와 상담하시기 바랍니다.
