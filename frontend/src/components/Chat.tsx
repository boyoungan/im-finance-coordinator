import { useState, useRef, useEffect, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import type { ChatMessage, ToolCallEvent, Product, SSEEvent, SimulationScenario } from "../types";
import ToolCallDisplay from "./ToolCallDisplay";
import ScenarioComparison from "./ScenarioComparison";

interface Props {
  onProductsFound: (products: Product[]) => void;
  onMessagesChange: (messages: ChatMessage[], history: { role: string; content: string }[]) => void;
  externalMessage: string | null;
  onExternalMessageConsumed: () => void;
  initialMessages?: ChatMessage[];
  initialHistory?: { role: string; content: string }[];
}

export default function Chat({
  onProductsFound,
  onMessagesChange,
  externalMessage,
  onExternalMessageConsumed,
  initialMessages = [],
  initialHistory = [],
}: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const conversationHistory = useRef<{ role: string; content: string }[]>(initialHistory);
  const sendingRef = useRef(false);

  // 경과 시간 타이머
  useEffect(() => {
    if (!isLoading) { setElapsed(0); return; }
    setElapsed(0);
    const start = Date.now();
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 200);
    return () => clearInterval(id);
  }, [isLoading]);

  // key={chatKey} 로 대화 전환 시 컴포넌트가 재마운트되므로 별도 초기화 불필요

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(scrollToBottom, [messages]);

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || sendingRef.current) return;
      sendingRef.current = true;

      const userMsg: ChatMessage = { role: "user", content: text };
      setMessages((prev) => [...prev, userMsg]);
      setInput("");
      setIsLoading(true);

      // assistant 메시지 placeholder
      const assistantMsg: ChatMessage = {
        role: "assistant",
        content: "",
        toolCalls: [],
        products: [],
      };
      setMessages((prev) => [...prev, assistantMsg]);

      // 최종 assistant 응답을 추적 (히스토리 저장용)
      let finalAssistantContent = "";

      const allProducts: Product[] = [];

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: text,
            conversation_history: conversationHistory.current,
          }),
        });

        const reader = response.body?.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        if (!reader) throw new Error("No response body");

        // SSE 이벤트 처리 함수 — event/data 쌍을 완전한 블록(\n\n)으로 처리
        const processEvent = (eventType: string, data: string) => {
          try {
            const parsed = JSON.parse(data);
            const event: SSEEvent = { type: eventType, data: parsed } as SSEEvent;

            if (event.type === "text") {
              finalAssistantContent += event.data.text;
              setMessages((prev) => {
                const updated = [...prev];
                const last = { ...updated[updated.length - 1] };
                if (last.role === "assistant") {
                  last.content += event.data.text;
                }
                updated[updated.length - 1] = last;
                return updated;
              });
            } else if (event.type === "tool_call") {
              const tc: ToolCallEvent = {
                tool: parsed.tool,
                input: parsed.input,
              };
              setMessages((prev) => {
                const updated = [...prev];
                const last = { ...updated[updated.length - 1] };
                if (last.role === "assistant") {
                  last.toolCalls = [...(last.toolCalls || []), tc];
                }
                updated[updated.length - 1] = last;
                return updated;
              });
            } else if (event.type === "tool_result") {
              const result = parsed.result;
              if (Array.isArray(result)) {
                const products = result.filter(
                  (r: Record<string, unknown>) => r.id && r.affiliate,
                ) as Product[];
                allProducts.push(...products);
              }
              setMessages((prev) => {
                const updated = [...prev];
                const last = { ...updated[updated.length - 1] };
                if (last.role === "assistant" && last.toolCalls) {
                  last.toolCalls = last.toolCalls.map((c) =>
                    c.tool === parsed.tool && c.result === undefined
                      ? { ...c, result }
                      : c,
                  );
                }
                updated[updated.length - 1] = last;
                return updated;
              });
            }
          } catch {
            // JSON 파싱 실패는 무시
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });

          // \n\n 단위로 SSE 이벤트 블록 분리
          const blocks = buffer.split("\n\n");
          buffer = blocks.pop() ?? "";

          for (const block of blocks) {
            if (!block.trim()) continue;
            let eventType = "";
            let dataLine = "";
            for (const line of block.split("\n")) {
              if (line.startsWith("event: ")) eventType = line.slice(7).trim();
              else if (line.startsWith("data: ")) dataLine = line.slice(6);
            }
            if (eventType && dataLine) processEvent(eventType, dataLine);
          }
        }

        // 대화 히스토리 업데이트 (실제 수신된 최종 내용으로 저장)
        conversationHistory.current.push(
          { role: "user", content: text },
          { role: "assistant", content: finalAssistantContent },
        );

        // 부모에게 메시지/히스토리 변경 알림
        setMessages((prev) => {
          onMessagesChange(prev, conversationHistory.current);
          return prev;
        });

        // 수집된 상품을 대시보드에 전달
        if (allProducts.length > 0) {
          // 중복 제거
          const unique = Array.from(
            new Map(allProducts.map((p) => [p.id, p])).values(),
          );
          onProductsFound(unique);
        }
      } catch (err) {
        setMessages((prev) => {
          const updated = [...prev];
          const last = { ...updated[updated.length - 1] };
          if (last.role === "assistant") {
            last.content =
              "죄송합니다, 서버 연결에 문제가 발생했습니다. 백엔드가 실행 중인지 확인해주세요.";
          }
          updated[updated.length - 1] = last;
          return updated;
        });
      } finally {
        sendingRef.current = false;
        setIsLoading(false);
      }
    },
    [onProductsFound],
  );

  // 외부에서 주입된 메시지 처리 (데모 페르소나)
  // sentExternalRef: StrictMode 이중 실행 및 isLoading 변화로 인한 중복 전송 방지
  const sendMessageRef = useRef(sendMessage);
  sendMessageRef.current = sendMessage;
  const sentExternalRef = useRef<string | null>(null);
  useEffect(() => {
    if (externalMessage && sentExternalRef.current !== externalMessage) {
      sentExternalRef.current = externalMessage;
      sendMessageRef.current(externalMessage);
      onExternalMessageConsumed();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalMessage, onExternalMessageConsumed]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="flex flex-col h-full">
      {/* 메시지 영역 */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center text-gray-400 mt-20">
            <div className="text-4xl mb-3">🏦</div>
            <p className="text-lg font-semibold text-im-primary">
              금동이에게 물어보세요
            </p>
            <p className="text-sm mt-1">
              왼쪽 데모 시나리오를 선택하거나 직접 질문해보세요
            </p>
          </div>
        )}
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`rounded-2xl px-4 py-3 ${
                msg.role === "user"
                  ? "max-w-[85%] bg-im-primary text-white rounded-br-md"
                  : "w-full bg-white text-gray-800 shadow-sm rounded-bl-md"
              }`}
            >
              {msg.role === "assistant" && msg.toolCalls && msg.toolCalls.length > 0 && (
                <ToolCallDisplay calls={msg.toolCalls} />
              )}
              {/* 시뮬레이션 결과 차트 */}
              {msg.role === "assistant" && msg.toolCalls && (() => {
                const simCalls = msg.toolCalls.filter(
                  (c) => c.tool === "simulate_life_finance" && c.result != null
                );
                if (simCalls.length === 0) return null;
                const scenarios: SimulationScenario[] = simCalls.map((c, i) => ({
                  label: `시나리오 ${String.fromCharCode(65 + i)}`,
                  data: Array.isArray(c.result) ? c.result : [],
                }));
                return <ScenarioComparison scenarios={scenarios} />;
              })()}
              {msg.role === "assistant" ? (
                <div className="text-sm leading-relaxed prose prose-sm max-w-none prose-headings:text-im-dark prose-headings:font-bold prose-h2:text-base prose-h3:text-sm prose-strong:text-gray-900 prose-ul:my-1 prose-li:my-0.5 prose-p:my-1">
                  <ReactMarkdown>{msg.content}</ReactMarkdown>
                  {isLoading && i === messages.length - 1 && (
                    <span className="inline-flex items-center gap-1.5">
                      <span className="typing-cursor" />
                      <span className="text-xs text-gray-400 ml-1">{elapsed}초</span>
                    </span>
                  )}
                </div>
              ) : (
                <div className="text-sm whitespace-pre-wrap leading-relaxed">
                  {msg.content}
                </div>
              )}
            </div>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* 입력 영역 */}
      <form onSubmit={handleSubmit} className="p-4 border-t bg-white">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="금융 상담 내용을 입력하세요..."
            disabled={isLoading}
            className="flex-1 rounded-xl border border-gray-300 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-im-secondary focus:border-transparent disabled:bg-gray-50"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="bg-im-primary text-white px-5 py-2.5 rounded-xl text-sm font-medium hover:bg-im-dark transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            전송
          </button>
        </div>
      </form>
    </div>
  );
}
