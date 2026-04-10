import type { ToolCallEvent } from "../types";

const TOOL_LABELS: Record<string, string> = {
  search_bank_products: "iM뱅크 상품 검색",
  search_insurance_products: "iM라이프생명 보험 검색",
  search_securities_products: "iM증권 펀드/연금 검색",
  search_capital_products: "iM캐피탈 상품 검색",
  check_compliance: "적합성 검사",
  simulate_life_finance: "생애 재무 시뮬레이션",
};

const TOOL_ICONS: Record<string, string> = {
  search_bank_products: "🏦",
  search_insurance_products: "🛡️",
  search_securities_products: "📈",
  search_capital_products: "🚗",
  check_compliance: "✅",
  simulate_life_finance: "📊",
};

// SVG 스피너
function Spinner() {
  return (
    <svg
      className="animate-spin w-3 h-3 text-im-secondary"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
    </svg>
  );
}

export default function ToolCallDisplay({ calls }: { calls: ToolCallEvent[] }) {
  if (calls.length === 0) return null;

  // 같은 tool 이름은 하나로 그룹핑, 순서 유지
  const order: string[] = [];
  const grouped = calls.reduce<Record<string, { count: number; done: boolean }>>(
    (acc, call) => {
      const key = call.tool;
      if (!acc[key]) {
        acc[key] = { count: 0, done: false };
        order.push(key);
      }
      acc[key].count += 1;
      if (call.result !== undefined) acc[key].done = true;
      return acc;
    },
    {},
  );

  const doneCount = order.filter((t) => grouped[t].done).length;
  const allDone = doneCount === order.length;

  return (
    <div className="mb-3 rounded-lg border border-gray-100 bg-gray-50 overflow-hidden">
      {/* 헤더 */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-gray-100">
        {!allDone && <Spinner />}
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
          조회 과정
        </span>
        {allDone ? (
          <span className="ml-auto text-xs text-green-600 font-medium">완료</span>
        ) : (
          <span className="ml-auto text-xs text-gray-400">
            {doneCount} / {order.length}
          </span>
        )}
      </div>

      {/* tool 목록 — 하나씩 순차 등장 */}
      <div className="flex flex-wrap gap-2 px-3 py-2">
        {order.map((tool, idx) => {
          const { count, done } = grouped[tool];
          return (
            <span
              key={tool}
              className={`tool-pill-enter inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border transition-colors duration-300 ${
                done
                  ? "bg-green-50 border-green-200 text-green-700"
                  : "bg-im-light border-im-secondary/50 text-im-primary"
              }`}
              style={{ animationDelay: `${idx * 120}ms` }}
            >
              {done ? (
                <span className="text-green-500">✓</span>
              ) : (
                <Spinner />
              )}
              <span>{TOOL_ICONS[tool] || "🔧"}</span>
              <span>{TOOL_LABELS[tool] || tool}</span>
              {count > 1 && (
                <span className="bg-white/60 text-gray-500 rounded-full px-1 leading-none">
                  {count}
                </span>
              )}
            </span>
          );
        })}
      </div>
    </div>
  );
}
