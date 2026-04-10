import { useState, useCallback, useEffect } from "react";
import Chat from "./components/Chat";
import ConversationList from "./components/ConversationList";
import PortfolioDashboard from "./components/PortfolioDashboard";
import ScenarioModal from "./components/ScenarioModal";
import type { Product, ChatMessage, Conversation } from "./types";

const STORAGE_KEY = "im_conversations";
const ACTIVE_KEY = "im_active_conversation";

function newConversation(): Conversation {
  return {
    id: crypto.randomUUID(),
    title: "새 대화",
    messages: [],
    history: [],
    products: [],
    createdAt: new Date(),
  };
}

function titleFromMessage(text: string): string {
  return text.length > 22 ? text.slice(0, 22) + "…" : text;
}

function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Conversation[];
    // createdAt은 JSON에서 string으로 복원되므로 Date로 변환
    return parsed.map((c) => ({ ...c, createdAt: new Date(c.createdAt) }));
  } catch {
    return [];
  }
}

function saveConversations(convs: Conversation[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(convs));
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(loadConversations);
  const [activeId, setActiveId] = useState<string | null>(
    () => localStorage.getItem(ACTIVE_KEY),
  );

  // conversations 변경 시 localStorage 저장
  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  // activeId 변경 시 localStorage 저장
  useEffect(() => {
    if (activeId) localStorage.setItem(ACTIVE_KEY, activeId);
    else localStorage.removeItem(ACTIVE_KEY);
  }, [activeId]);
  const [externalMessage, setExternalMessage] = useState<string | null>(null);
  const [showScenarios, setShowScenarios] = useState(false);

  const activeConv = conversations.find((c) => c.id === activeId) ?? null;

  // 새 대화 시작
  const handleNew = useCallback(() => {
    const conv = newConversation();
    setConversations((prev) => [conv, ...prev]);
    setActiveId(conv.id);
    setExternalMessage(null);
  }, []);

  // 시나리오 선택 → 새 대화 생성 후 메시지 주입
  const handleSelectScenario = useCallback(
    (message: string) => {
      const conv: Conversation = {
        ...newConversation(),
        title: titleFromMessage(message),
      };
      setConversations((prev) => [conv, ...prev]);
      setActiveId(conv.id);
      setExternalMessage(message);
    },
    [],
  );

  const handleExternalMessageConsumed = useCallback(() => {
    setExternalMessage(null);
  }, []);

  // 대화 삭제
  const handleDelete = useCallback((id: string) => {
    setConversations((prev) => prev.filter((c) => c.id !== id));
    setActiveId((prev) => (prev === id ? null : prev));
  }, []);

  // Chat이 메시지/히스토리 변경을 알릴 때
  const handleMessagesChange = useCallback(
    (messages: ChatMessage[], history: { role: string; content: string }[]) => {
      if (!activeId) return;
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== activeId) return c;
          const firstUserMsg = messages.find((m) => m.role === "user");
          return {
            ...c,
            messages,
            history,
            title: firstUserMsg ? titleFromMessage(firstUserMsg.content) : c.title,
          };
        }),
      );
    },
    [activeId],
  );

  // 추천 상품 수신
  const handleProductsFound = useCallback(
    (products: Product[]) => {
      if (!activeId) return;
      setConversations((prev) =>
        prev.map((c) => (c.id === activeId ? { ...c, products } : c)),
      );
    },
    [activeId],
  );

  // 대화 전환 시 초기화 키 역할
  const chatKey = activeId ?? "__empty__";

  return (
    <div className="h-screen flex flex-col">
      {/* 헤더 */}
      <header className="bg-im-primary text-white px-6 py-3 flex items-center justify-between shadow-md flex-shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-im-accent rounded-full flex items-center justify-center text-lg font-bold text-im-dark">
            금
          </div>
          <div>
            <h1 className="text-lg font-bold leading-tight">금동이</h1>
            <p className="text-xs text-blue-200">내인생의 금융 동반자 <span className="text-xs text-gray-200">iM금융그룹 AI 에이전트 플랫폼</span></p>
          </div>
        </div>
        <div className="flex items-center gap-4 text-xs text-blue-200">
          <span>iM뱅크</span>
          <span>iM라이프생명</span>
          <span>iM증권</span>
          <span>iM캐피탈</span>
          <span>iM저축은행</span>
          <span>iM자산운용</span>
        </div>
      </header>

      {/* 메인 */}
      <div className="flex-1 flex overflow-hidden">
        {/* 왼쪽: 대화 이력 */}
        <aside className="w-64 bg-white border-r flex flex-col flex-shrink-0">
          <ConversationList
            conversations={conversations}
            activeId={activeId}
            onSelect={setActiveId}
            onDelete={handleDelete}
            onNew={handleNew}
            onOpenScenarios={() => setShowScenarios(true)}
          />
        </aside>

        {/* 가운데: 채팅 */}
        <main className="flex-1 flex flex-col bg-gray-50 min-w-0">
          {activeId ? (
            <Chat
              key={chatKey}
              onProductsFound={handleProductsFound}
              onMessagesChange={handleMessagesChange}
              externalMessage={externalMessage}
              onExternalMessageConsumed={handleExternalMessageConsumed}
              initialMessages={activeConv?.messages ?? []}
              initialHistory={activeConv?.history ?? []}
            />
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
              <div className="text-5xl mb-4">🏦</div>
              <p className="text-lg font-semibold text-im-primary">금동이에게 물어보세요</p>
              <p className="text-sm mt-2">왼쪽에서 새 대화를 시작하거나 데모 시나리오를 선택하세요</p>
              <div className="flex gap-3 mt-6">
                <button
                  onClick={handleNew}
                  className="px-4 py-2 bg-im-primary text-white text-sm rounded-lg hover:bg-im-dark transition-colors"
                >
                  + 새 대화
                </button>
                <button
                  onClick={() => setShowScenarios(true)}
                  className="px-4 py-2 border border-im-secondary text-im-primary text-sm rounded-lg hover:bg-im-light transition-colors"
                >
                  🎭 데모 시나리오
                </button>
              </div>
            </div>
          )}
        </main>

        {/* 오른쪽: 포트폴리오 */}
        <aside className="w-80 bg-white border-l p-4 overflow-y-auto flex-shrink-0">
          <PortfolioDashboard products={activeConv?.products ?? []} />
          {(activeConv?.products ?? []).length === 0 && (
            <div className="text-center text-gray-400 mt-20">
              <div className="text-3xl mb-2">📊</div>
              <p className="text-sm">상담이 시작되면 추천 상품이 여기에 표시됩니다</p>
            </div>
          )}
        </aside>
      </div>

      {/* 푸터 */}
      <footer className="bg-gray-100 text-center text-xs text-gray-400 py-2 border-t flex-shrink-0">
        본 서비스는 데모 목적이며, 실제 금융 상담이 아닙니다. 투자 결정 시 전문가와 상담하세요.
      </footer>

      {/* 데모 시나리오 팝업 */}
      {showScenarios && (
        <ScenarioModal
          onSelect={handleSelectScenario}
          onClose={() => setShowScenarios(false)}
        />
      )}
    </div>
  );
}
