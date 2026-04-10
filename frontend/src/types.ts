export interface Product {
  id: string;
  affiliate: string;
  affiliate_kr: string;
  category: string;
  name: string;
  name_kr: string;
  description: string;
  features: string[];
  target_life_stage: string[];
  risk_level: string;
  details: Record<string, unknown>;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  toolCalls?: ToolCallEvent[];
  products?: Product[];
}

export interface ToolCallEvent {
  tool: string;
  input: Record<string, unknown>;
  result?: unknown;
}

// 시뮬레이션 연도별 데이터
export interface SimulationYearData {
  year: number;
  assets: number;
  debt: number;
  net_worth: number;
  monthly_cashflow: number;
}

// 시뮬레이션 시나리오
export interface SimulationScenario {
  label: string;
  data: SimulationYearData[];
}

export type SSEEvent =
  | { type: "text"; data: { text: string } }
  | { type: "tool_call"; data: { tool: string; input: Record<string, unknown> } }
  | { type: "tool_result"; data: { tool: string; result: unknown } }
  | { type: "done"; data: { status: string } };

// 대화 세션
export interface Conversation {
  id: string;
  title: string;
  messages: ChatMessage[];
  history: { role: string; content: string }[];
  products: Product[];
  createdAt: Date;
}

// 데모 페르소나
export interface Persona {
  name: string;
  description: string;
  message: string;
  emoji: string;
}

export const DEMO_PERSONAS: Persona[] = [
  {
    name: "사회초년생 김민준",
    description: "26세, 연봉 3,500만원",
    message:
      "안녕하세요, 26세 직장인입니다. 연봉 3,500만원이고 이제 막 사회생활을 시작했어요. 비상금 마련과 소액 투자를 시작하고 싶은데, 어떤 상품들이 좋을까요? 투자 경험은 없고 안정적인 걸 선호합니다.",
    emoji: "👨‍💼",
  },
  {
    name: "신혼부부 이서연",
    description: "33세, 연봉 5,000만원, 2년 내 내집마련",
    message:
      "안녕하세요, 33세 신혼부부입니다. 연봉 5,000만원이고 2년 내에 아파트를 구매하려고 해요. 주택담보대출 시뮬레이션과 함께 종신보험, 단기 안정형 투자 상품도 알아보고 싶습니다. 투자성향은 중립적인 편이에요.",
    emoji: "👩‍❤️‍👨",
  },
  {
    name: "은퇴준비 박정수",
    description: "52세, 연봉 7,000만원, 대학생 자녀",
    message:
      "안녕하세요, 52세이고 연봉 7,000만원입니다. 대학생 자녀가 있고 은퇴를 10년 정도 앞두고 있어요. 연금저축, IRP, 건강보험 등 은퇴 준비에 맞는 포트폴리오를 추천해주세요. 안정적인 투자를 선호합니다.",
    emoji: "👨‍🦳",
  },
  {
    name: "자녀교육 최지영",
    description: "40세, 연봉 6,000만원, 초등학생 자녀 2명",
    message:
      "안녕하세요, 40세 맞벌이 주부입니다. 연봉 6,000만원이고 초등학생 자녀가 둘 있어요. 자녀 교육비 마련을 위한 적금이나 어린이 보험과 함께, 제 노후도 대비하고 싶습니다. 10년 정도 장기로 안정적으로 운용하고 싶고, 투자 경험은 조금 있는 편입니다.",
    emoji: "👩‍👧‍👦",
  },
];
