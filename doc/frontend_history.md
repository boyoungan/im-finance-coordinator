# Frontend 구현 히스토리

## 개요

금동이(iM AI 금융 코디네이터) 프론트엔드는 React + Vite + TypeScript + Tailwind CSS로 구현되었다.
3-panel 레이아웃(데모 시나리오 | 채팅 | 포트폴리오 대시보드)으로 구성되어 있고, 백엔드 SSE 스트리밍을 실시간 파싱하여 AI 에이전트의 tool 호출 과정과 응답을 표시한다.

---

## 1단계: 프로젝트 초기 설정

### Vite + React + TypeScript 수동 구성

`npm create vite`가 기존 디렉토리에서 실행되지 않아, 수동으로 프로젝트를 구성했다.

```
frontend/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.js
├── postcss.config.js
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── index.css
    ├── types.ts
    ├── vite-env.d.ts
    └── components/
        ├── Chat.tsx
        ├── CustomerProfile.tsx
        ├── PortfolioDashboard.tsx
        ├── ProductCard.tsx
        └── ToolCallDisplay.tsx
```

### 주요 의존성 (`package.json`)

- **런타임**: react 19.1, react-dom 19.1
- **빌드**: vite 6.3, @vitejs/plugin-react 4.4, typescript 5.7
- **스타일**: tailwindcss 3.4, autoprefixer, postcss

### Vite 설정 (`vite.config.ts`)

- 개발 서버 포트: `5173`
- API 프록시: `/api` → `http://localhost:8000` (백엔드로 위임)

### Tailwind 설정 (`tailwind.config.js`)

iM금융그룹 브랜드 컬러를 커스텀 색상으로 정의:

```js
colors: {
  im: {
    primary: "#1B4D8E",    // 메인 파랑
    secondary: "#2E86DE",  // 밝은 파랑
    accent: "#F5A623",     // 골드 포인트
    light: "#EBF2FA",      // 연한 배경
    dark: "#0D2B4E",       // 진한 네이비
  }
}
```

### 글로벌 CSS (`src/index.css`)

- Tailwind 기본 레이어 (`@tailwind base/components/utilities`)
- 기본 폰트: Pretendard → system-ui 폴백
- 커스텀 스크롤바 (6px, 연한 파랑)
- 타이핑 커서 애니메이션 (`typing-cursor::after` — 깜빡이는 `▌` 커서)

---

## 2단계: TypeScript 타입 정의 (`src/types.ts`)

### 데이터 타입

- **Product**: 백엔드 `Product` Pydantic 모델과 1:1 대응. `details: Record<string, unknown>`으로 유연한 추가 속성 처리
- **ChatMessage**: `role` (user/assistant), `content`, 선택적 `toolCalls`와 `products`
- **ToolCallEvent**: `tool` 이름, `input` 파라미터, 선택적 `result`

### SSE 이벤트 타입

```typescript
type SSEEvent =
  | { type: "text"; data: { text: string } }
  | { type: "tool_call"; data: { tool: string; input: Record<string, unknown> } }
  | { type: "tool_result"; data: { tool: string; result: unknown } }
  | { type: "done"; data: { status: string } };
```

### 데모 페르소나 (`DEMO_PERSONAS`)

CLAUDE.md에 정의된 3개 데모 시나리오를 상수 배열로 정의:

1. **사회초년생 김민준** (26세, 연봉 3,500만원) — 비상금 마련 + 소액 투자, 안정 선호
2. **신혼부부 이서연** (33세, 연봉 5,000만원) — 2년 내 주택구매, 종신보험 + 안정형 펀드
3. **은퇴준비 박정수** (52세, 연봉 7,000만원) — 연금저축 + IRP + 건강보험, 안정 투자

---

## 3단계: 컴포넌트 구현

### `App.tsx` — 메인 레이아웃

3-panel 레이아웃:
- **헤더**: 금동이 로고(금색 원형 `금` 아이콘) + 태그라인("여섯 계열사, 한 명의 AI") + 6개 계열사 이름
- **왼쪽 사이드바** (w-72): `CustomerProfile` — 데모 시나리오 선택
- **중앙** (flex-1): `Chat` — 채팅 인터페이스
- **오른쪽 사이드바** (w-80): `PortfolioDashboard` — 추천 상품 카드
- **푸터**: 데모 목적 면책 고지

상태 관리:
- `products: Product[]` — 대시보드에 표시할 추천 상품 목록
- `externalMessage: string | null` — 데모 페르소나 선택 시 Chat으로 전달할 메시지
- `isLoading: boolean` — 로딩 중 시나리오 버튼 비활성화

데이터 흐름:
1. `CustomerProfile` → `handleSelectPersona()` → `externalMessage` 설정
2. `Chat` → `useEffect`로 `externalMessage` 감지 → `sendMessage()` 자동 호출
3. `Chat` → SSE tool_result에서 상품 추출 → `onProductsFound()` → `products` 업데이트
4. `PortfolioDashboard` → `products` 렌더링

### `Chat.tsx` — SSE 스트리밍 채팅

핵심 컴포넌트. 백엔드 `/api/chat` SSE 스트리밍을 실시간 파싱한다.

**상태:**
- `messages: ChatMessage[]` — 대화 메시지 배열
- `input: string` — 입력 필드 텍스트
- `isLoading: boolean` — 전송 중 상태
- `conversationHistory` (useRef) — 백엔드에 보낼 대화 히스토리

**`sendMessage()` 흐름:**
1. user 메시지를 `messages`에 추가
2. 빈 assistant 메시지 placeholder 추가
3. `fetch("/api/chat", { method: "POST" })` → ReadableStream 획득
4. `reader.read()` 루프:
   - 버퍼 기반 SSE 라인 파싱 (`event: `, `data: `)
   - `text` 이벤트 → assistant 메시지 `content`에 텍스트 누적 (실시간 타이핑 효과)
   - `tool_call` 이벤트 → `toolCalls` 배열에 추가 (진행 상태 표시)
   - `tool_result` 이벤트 → 해당 tool call에 result 연결 + 상품 데이터 수집
5. 스트림 종료 후 대화 히스토리 업데이트
6. 수집된 상품을 `Map`으로 중복 제거 후 `onProductsFound()` 호출

**UI 구성:**
- 빈 상태: 은행 아이콘 + "금동이에게 물어보세요" 안내 텍스트
- user 메시지: 오른쪽 정렬, `bg-im-primary` 파란 버블
- assistant 메시지: 왼쪽 정렬, 흰색 버블 + 그림자
- assistant 메시지 내부에 `ToolCallDisplay` 삽입 (tool 호출 시각화)
- 로딩 중 마지막 assistant 메시지에 타이핑 커서 (`typing-cursor` CSS 클래스)
- 하단 입력폼: 텍스트 input + 전송 버튼, 로딩 시 비활성화

**에러 처리:**
- fetch 실패 시 assistant 메시지에 "서버 연결에 문제가 발생했습니다" 텍스트 표시

### `CustomerProfile.tsx` — 데모 시나리오 선택

`DEMO_PERSONAS` 배열을 버튼 카드로 렌더링한다.

- 각 카드: 이모지 아이콘 + 이름 + 설명 (나이, 연봉)
- 클릭 시 `onSelectPersona(persona.message)` 호출 → Chat에 자동 전송
- `disabled` prop으로 로딩 중 비활성화

### `ToolCallDisplay.tsx` — Tool 호출 시각화

assistant 메시지 내부에서 AI의 tool 호출 과정을 실시간 표시하는 컴포넌트.

- 5개 tool에 대한 한글 라벨 매핑: `search_bank_products` → "iM뱅크 상품 검색" 등
- 5개 tool에 대한 아이콘 매핑: 🏦, 🛡️, 📈, 🚗, ✅
- 각 tool call 행: 아이콘 + 라벨 + 상태("조회 중..." 또는 "완료")
- 진행 중: `animate-pulse` 파란색 텍스트
- 완료: 초록색 "완료" 텍스트

### `ProductCard.tsx` — 상품 카드

개별 금융 상품을 카드 형태로 표시한다.

**시각 요소:**
- 왼쪽 색상 보더: 계열사별 구분 (뱅크=파랑, 생명=에메랄드, 증권=보라, 캐피탈=주황)
- 위험등급 뱃지: very_low(초록), low(파랑), medium(노랑), high(빨강)
- 상품 특징 태그: 최대 3개, `bg-im-light` 배경의 작은 알약형
- 주요 수치: 금리, 월 보험료, 기대수익률 (해당하는 값만 조건부 렌더링)

**타입 처리:**
`Product.details`가 `Record<string, unknown>`이므로, 렌더링 시 `as Record<string, number | string | undefined>`로 캐스팅하여 TypeScript 타입 에러 해결.

### `PortfolioDashboard.tsx` — 포트폴리오 대시보드

오른쪽 사이드바에서 추천 상품 목록을 계열사별로 그룹핑하여 표시한다.

- `products`가 비어있으면 `null` 반환 (App.tsx에서 빈 상태 안내 텍스트 별도 표시)
- `reduce`로 `affiliate_kr` 기준 그룹핑 → 계열사 헤더 + `ProductCard` 목록
- `App.tsx`에서 빈 상태: 📊 아이콘 + "상담이 시작되면 추천 상품이 여기에 표시됩니다"

---

## 4단계: TypeScript 빌드 검증

`npx tsc --noEmit` 실행 결과:

- **초기 에러**: `ProductCard.tsx`에서 `product.details.interest_rate` 등이 `unknown` 타입이라 JSX에서 `ReactNode`로 사용 불가
- **해결**: `product.details`를 `Record<string, number | string | undefined>`로 캐스팅하고, 렌더링 시 `String()` / `Number()` 래핑
- **최종 결과**: 에러 0건

---

## 실행 방법

```bash
cd frontend
npm install
npm run dev   # http://localhost:5173
```

Vite 프록시 설정으로 `/api/*` 요청은 자동으로 `http://localhost:8000`으로 포워딩된다.
