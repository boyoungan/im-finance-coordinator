import { useEffect, useState } from "react";
import { DEMO_PERSONAS, type Persona } from "../types";

interface Props {
  onSelect: (message: string) => void;
  onClose: () => void;
}

export default function ScenarioModal({ onSelect, onClose }: Props) {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 헤더 */}
        <div className="flex items-center justify-between px-5 py-4 border-b flex-shrink-0">
          <div>
            <h2 className="text-base font-bold text-im-dark">데모 시나리오</h2>
            <p className="text-xs text-gray-400 mt-0.5">
              고객 유형을 선택하면 자동으로 상담이 시작됩니다
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 text-gray-400 transition-colors"
          >
            ✕
          </button>
        </div>

        {/* 시나리오 목록 */}
        <div className="p-4 space-y-3 overflow-y-auto">
          {DEMO_PERSONAS.map((persona: Persona, i: number) => {
            const isExpanded = expandedIndex === i;
            return (
              <div
                key={persona.name}
                className="rounded-xl border border-gray-200 hover:border-im-secondary transition-colors overflow-hidden"
              >
                {/* 카드 헤더 — 클릭 시 상담 시작 */}
                <div className="flex items-center gap-3 p-4">
                  <span className="text-2xl flex-shrink-0">{persona.emoji}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900">
                      {persona.name}
                    </p>
                    <p className="text-xs text-gray-500">{persona.description}</p>
                  </div>
                  {/* 전체보기 토글 */}
                  <button
                    onClick={() => setExpandedIndex(isExpanded ? null : i)}
                    className="flex-shrink-0 text-xs text-im-secondary hover:text-im-primary px-2 py-1 rounded hover:bg-im-light transition-colors"
                  >
                    {isExpanded ? "접기 ▲" : "전체보기 ▼"}
                  </button>
                  {/* 시작 버튼 */}
                  <button
                    onClick={() => {
                      onSelect(persona.message);
                      onClose();
                    }}
                    className="flex-shrink-0 text-xs bg-im-primary text-white px-3 py-1.5 rounded-lg hover:bg-im-dark transition-colors"
                  >
                    시작
                  </button>
                </div>

                {/* 질문 전체 내용 — 펼쳤을 때만 표시 */}
                {isExpanded && (
                  <div className="px-4 pb-4 pt-0">
                    <div className="bg-gray-50 rounded-lg p-3 text-sm text-gray-600 leading-relaxed border-l-4 border-im-secondary">
                      {persona.message}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
