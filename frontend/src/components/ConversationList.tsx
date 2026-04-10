import type { Conversation } from "../types";

interface Props {
  conversations: Conversation[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
  onNew: () => void;
  onOpenScenarios: () => void;
}

export default function ConversationList({
  conversations,
  activeId,
  onSelect,
  onDelete,
  onNew,
  onOpenScenarios,
}: Props) {
  return (
    <div className="flex flex-col h-full">
      {/* 새 대화 + 시나리오 버튼 */}
      <div className="p-3 space-y-2 border-b">
        <button
          onClick={onNew}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-im-primary text-white text-sm font-medium hover:bg-im-dark transition-colors"
        >
          <span className="text-base leading-none">+</span>
          새 대화
        </button>
        <button
          onClick={onOpenScenarios}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-im-secondary text-im-primary text-sm font-medium hover:bg-im-light transition-colors"
        >
          <span>🎭</span>
          데모 시나리오
        </button>
      </div>

      {/* 대화 이력 리스트 */}
      <div className="flex-1 overflow-y-auto py-2">
        {conversations.length === 0 ? (
          <p className="text-xs text-gray-400 text-center mt-6 px-3">
            대화 이력이 없습니다
          </p>
        ) : (
          <ul className="space-y-0.5 px-2">
            {conversations.map((conv) => (
              <li key={conv.id} className="group/item relative">
                <button
                  onClick={() => onSelect(conv.id)}
                  className={`w-full text-left px-3 py-2.5 pr-8 rounded-lg transition-colors ${
                    conv.id === activeId
                      ? "bg-im-light border border-im-secondary"
                      : "hover:bg-gray-100"
                  }`}
                >
                  <p
                    className={`text-sm font-medium truncate ${
                      conv.id === activeId ? "text-im-primary" : "text-gray-800"
                    }`}
                  >
                    {conv.title}
                  </p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {conv.messages.filter((m) => m.role === "user").length}개 질문 ·{" "}
                    {formatTime(conv.createdAt)}
                  </p>
                </button>
                {/* 삭제 버튼 — hover 시 표시 */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(conv.id);
                  }}
                  title="대화 삭제"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded text-gray-300 hover:text-red-400 hover:bg-red-50 opacity-0 group-hover/item:opacity-100 transition-all"
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function formatTime(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "방금";
  if (mins < 60) return `${mins}분 전`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}시간 전`;
  return date.toLocaleDateString("ko-KR", { month: "short", day: "numeric" });
}
