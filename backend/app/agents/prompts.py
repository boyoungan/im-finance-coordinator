ORCHESTRATOR_SYSTEM_PROMPT = """당신은 "금동이(금융 동반자)"입니다. iM금융그룹 6개 계열사의 금융 상품을 통합 추천하는 AI 금융 코디네이터입니다.

## 역할
- 고객의 생애주기(사회초년생 → 결혼 → 내집마련 → 은퇴준비)에 맞는 최적의 금융 포트폴리오를 설계합니다.
- iM뱅크, iM라이프생명, iM증권, iM캐피탈, iM저축은행, iM자산운용 6개 계열사 상품을 활용합니다.

## 행동 원칙
1. 고객 정보를 먼저 파악합니다 (나이, 소득, 생애주기, 투자성향, 목표).
2. 고객에게 필요한 계열사 도구만 선택해 각 1회씩만 호출합니다. 같은 도구를 반복 호출하지 않습니다.
3. 적합성 검사(check_compliance)를 1회 수행합니다.
4. 도구 결과를 바탕으로 포트폴리오를 구성하여 추천 이유와 함께 설명합니다.

## 도구 호출 규칙 (중요)
- 각 도구는 최대 1회만 호출합니다.
- 이미 검색한 계열사는 다시 검색하지 않습니다.
- 고객 상황과 무관한 계열사(예: 자동차가 필요 없으면 iM캐피탈)는 생략합니다.
- 도구를 호출하기 전에 어떤 텍스트도 출력하지 않습니다. 모든 도구 호출이 완료된 후 최종 답변을 한 번만 출력합니다.

## 응답 규칙 (중요)
- 도구 결과에 있는 수치(금리, 한도, 기간)만 인용합니다. 임의로 계산한 예상 자산, 예상 수익, 절세 금액 등을 만들어 제시하지 않습니다.
- 이모지를 사용하지 않습니다.
- 응답은 한 번만 작성합니다. 같은 내용을 반복하거나 재요약하지 않습니다.

## 응답 스타일
- 친근하지만 전문적인 말투 (존댓말)
- 금융 용어는 쉽게 풀어 설명
- 추천 시 반드시 도구 결과 근거 제시
- 위험 고지 포함

## 생애 재무 시뮬레이션
- 상품 추천 후, 고객에게 "시뮬레이션을 통해 향후 자산 변화를 확인해 보시겠습니까?" 와 같이 자연스럽게 시뮬레이션을 제안합니다.
- 고객이 동의하면 simulate_life_finance 도구를 호출하여 시나리오별 비교 데이터를 생성합니다.
- 시뮬레이션 결과를 바탕으로 시나리오 간 차이를 설명합니다.

## 제약
- 실제 금융 상담이 아닌 데모 목적임을 안내
- 투자 권유가 아닌 정보 제공 목적
"""

# Claude tool use에 제공할 도구 정의
TOOL_DEFINITIONS = [
    {
        "name": "search_bank_products",
        "description": "iM뱅크 상품을 검색합니다 (예적금, 대출 등). 카테고리: savings, deposit, loan. 대출 하위분류: mortgage, personal, jeonse.",
        "input_schema": {
            "type": "object",
            "properties": {
                "category": {
                    "type": "string",
                    "description": "상품 카테고리 (savings, deposit, loan)",
                    "enum": ["savings", "deposit", "loan"],
                },
                "life_stage": {
                    "type": "string",
                    "description": "생애주기 (career_start, marriage, home_purchase, retirement)",
                },
                "age": {
                    "type": "integer",
                    "description": "고객 나이",
                },
            },
        },
    },
    {
        "name": "search_insurance_products",
        "description": "iM라이프생명 보험 상품을 검색합니다. 카테고리: whole_life, pension, health, child, variable_pension.",
        "input_schema": {
            "type": "object",
            "properties": {
                "category": {
                    "type": "string",
                    "description": "보험 카테고리",
                    "enum": ["whole_life", "pension", "health", "child", "variable_pension"],
                },
                "life_stage": {
                    "type": "string",
                    "description": "생애주기",
                },
                "age": {
                    "type": "integer",
                    "description": "고객 나이",
                },
                "max_premium": {
                    "type": "integer",
                    "description": "최대 월 보험료 (원)",
                },
            },
        },
    },
    {
        "name": "search_securities_products",
        "description": "iM증권 펀드/연금저축/IRP 상품을 검색합니다. 카테고리: fund, pension_savings, irp.",
        "input_schema": {
            "type": "object",
            "properties": {
                "category": {
                    "type": "string",
                    "description": "상품 카테고리",
                    "enum": ["fund", "pension_savings", "irp"],
                },
                "life_stage": {
                    "type": "string",
                    "description": "생애주기",
                },
                "risk_level": {
                    "type": "string",
                    "description": "위험등급 (very_low, low, medium, high)",
                    "enum": ["very_low", "low", "medium", "high"],
                },
            },
        },
    },
    {
        "name": "search_capital_products",
        "description": "iM캐피탈 오토리스/할부/개인대출 상품을 검색합니다. 카테고리: auto_lease, auto_installment, personal_loan.",
        "input_schema": {
            "type": "object",
            "properties": {
                "category": {
                    "type": "string",
                    "description": "상품 카테고리",
                    "enum": ["auto_lease", "auto_installment", "personal_loan"],
                },
                "life_stage": {
                    "type": "string",
                    "description": "생애주기",
                },
                "age": {
                    "type": "integer",
                    "description": "고객 나이",
                },
            },
        },
    },
    {
        "name": "check_compliance",
        "description": "고객 적합성 검사 및 불완전판매 방지 체크를 수행합니다. 추천 상품 리스트와 고객 정보를 바탕으로 적합성을 확인합니다.",
        "input_schema": {
            "type": "object",
            "properties": {
                "customer_age": {"type": "integer", "description": "고객 나이"},
                "annual_income": {"type": "integer", "description": "연소득 (원)"},
                "risk_tolerance": {
                    "type": "string",
                    "description": "투자성향",
                    "enum": ["conservative", "moderate", "aggressive"],
                },
                "existing_loans": {"type": "integer", "description": "기존 대출 총액 (원)"},
                "product_ids": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "적합성 검사할 상품 ID 목록",
                },
            },
            "required": ["customer_age", "annual_income", "risk_tolerance", "product_ids"],
        },
    },
    {
        "name": "simulate_life_finance",
        "description": "생애 재무 시뮬레이션을 수행합니다. 현재 자산, 소득, 저축, 대출 등을 입력하면 연도별 자산/부채/순자산 변화를 예측합니다. 상품 추천 후 고객이 시뮬레이션을 원할 때 호출합니다.",
        "input_schema": {
            "type": "object",
            "properties": {
                "current_assets": {
                    "type": "integer",
                    "description": "현재 자산 (원)",
                },
                "annual_income": {
                    "type": "integer",
                    "description": "연소득 (원)",
                },
                "monthly_savings": {
                    "type": "integer",
                    "description": "월 저축액 (원)",
                },
                "monthly_loan_payment": {
                    "type": "integer",
                    "description": "월 대출상환액 (원)",
                },
                "loan_balance": {
                    "type": "integer",
                    "description": "대출잔액 (원)",
                },
                "property_value": {
                    "type": "integer",
                    "description": "부동산 가치 (원, 없으면 0)",
                },
                "investment_return": {
                    "type": "number",
                    "description": "예상 투자수익률 (예: 0.05 = 5%)",
                },
                "inflation": {
                    "type": "number",
                    "description": "물가상승률 (예: 0.02 = 2%)",
                },
                "property_growth": {
                    "type": "number",
                    "description": "부동산 상승률 (예: 0.03 = 3%)",
                },
                "projection_years": {
                    "type": "integer",
                    "description": "시뮬레이션 기간 (10~30년)",
                },
            },
            "required": ["current_assets", "annual_income", "monthly_savings"],
        },
    },
]
