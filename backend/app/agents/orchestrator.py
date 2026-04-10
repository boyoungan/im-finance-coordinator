import json
import logging
import anthropic
from openai import OpenAI
from collections.abc import AsyncGenerator

from app.config import get_settings

logger = logging.getLogger(__name__)


def _log_request(provider: str, model: str, messages: list[dict], system: str | None = None) -> None:
    logger.info("=" * 60)
    logger.info("[API REQUEST] provider=%s model=%s", provider, model)
    if system:
        logger.info("[SYSTEM PROMPT]\n%s", system)
    logger.info("[MESSAGES] count=%d", len(messages))
    for i, msg in enumerate(messages):
        role = msg.get("role", "?")
        content = msg.get("content", "")
        if isinstance(content, str):
            logger.info("  [%d] %s: %s", i, role, content[:500] + ("..." if len(content) > 500 else ""))
        elif isinstance(content, list):
            for block in content:
                btype = block.get("type") if isinstance(block, dict) else getattr(block, "type", "?")
                logger.info("  [%d] %s: <block type=%s>", i, role, btype)
    logger.info("=" * 60)


def _log_response(provider: str, text: str | None, tool_calls: list) -> None:
    logger.info("[API RESPONSE] provider=%s", provider)
    if text:
        logger.info("  text: %s", text[:500] + ("..." if len(text) > 500 else ""))
    for tc in tool_calls:
        logger.info("  tool_call: %s", tc)


def _log_tool(name: str, input_data: dict, result: str) -> None:
    logger.info("[TOOL] %s input=%s", name, json.dumps(input_data, ensure_ascii=False)[:300])
    logger.info("[TOOL] %s result=%s", name, result[:300] + ("..." if len(result) > 300 else ""))
from app.agents.prompts import ORCHESTRATOR_SYSTEM_PROMPT, TOOL_DEFINITIONS
from app.tools.bank import search_bank_products
from app.tools.insurance import search_insurance_products
from app.tools.securities import search_securities_products
from app.tools.capital import search_capital_products
from app.tools.compliance import check_suitability
from app.tools.simulator import simulate_life_finance
from app.models.customer import CustomerProfile, RiskTolerance


def _anthropic_to_openai_tools(tool_defs: list[dict]) -> list[dict]:
    """Anthropic tool 정의를 OpenAI/Ollama 형식으로 변환"""
    result = []
    for t in tool_defs:
        result.append({
            "type": "function",
            "function": {
                "name": t["name"],
                "description": t["description"],
                "parameters": t["input_schema"],
            },
        })
    return result


def _execute_tool(name: str, input_data: dict) -> str:
    """tool use 요청을 실제 함수 호출로 매핑"""
    try:
        if name == "search_bank_products":
            results = search_bank_products(**input_data)
            return json.dumps([r.model_dump() for r in results], ensure_ascii=False)

        elif name == "search_insurance_products":
            results = search_insurance_products(**input_data)
            return json.dumps([r.model_dump() for r in results], ensure_ascii=False)

        elif name == "search_securities_products":
            results = search_securities_products(**input_data)
            return json.dumps([r.model_dump() for r in results], ensure_ascii=False)

        elif name == "search_capital_products":
            results = search_capital_products(**input_data)
            return json.dumps([r.model_dump() for r in results], ensure_ascii=False)

        elif name == "check_compliance":
            # 적합성 검사를 위해 모든 상품 로드
            all_products = (
                search_bank_products()
                + search_insurance_products()
                + search_securities_products()
                + search_capital_products()
            )
            product_ids = input_data.get("product_ids", [])
            target_products = [p for p in all_products if p.id in product_ids]

            customer = CustomerProfile(
                name="고객",
                age=input_data["customer_age"],
                annual_income=input_data["annual_income"],
                risk_tolerance=RiskTolerance(input_data["risk_tolerance"]),
                existing_loans=input_data.get("existing_loans", 0),
            )
            result = check_suitability(customer, target_products)
            return json.dumps(result, ensure_ascii=False)

        elif name == "simulate_life_finance":
            results = simulate_life_finance(**input_data)
            return json.dumps(results, ensure_ascii=False)

        else:
            return json.dumps({"error": f"Unknown tool: {name}"})
    except Exception as e:
        return json.dumps({"error": str(e)}, ensure_ascii=False)


async def chat_stream(
    messages: list[dict],
    conversation_history: list[dict] | None = None,
) -> AsyncGenerator[str, None]:
    """SSE 스트리밍으로 오케스트레이터 응답 생성

    Yields:
        SSE 형식 문자열 (event: type\\ndata: ...\\n\\n)
    """
    settings = get_settings()

    # 대화 히스토리 구성
    all_messages = list(conversation_history or [])
    all_messages.extend(messages)

    if settings.llm_provider == "ollama":
        async for chunk in _chat_stream_ollama(all_messages, settings):
            yield chunk
    else:
        async for chunk in _chat_stream_anthropic(all_messages, settings):
            yield chunk


async def _chat_stream_anthropic(
    all_messages: list[dict],
    settings,
) -> AsyncGenerator[str, None]:
    client = anthropic.Anthropic(api_key=settings.anthropic_api_key)
    called_tools: set[str] = set()
    max_iterations = 6

    for iteration in range(max_iterations):
        _log_request("anthropic", settings.model_name, all_messages, ORCHESTRATOR_SYSTEM_PROMPT)

        collected_text = ""
        collected_tool_uses: list[dict] = []  # {id, name, input_str}
        stop_reason = None
        text_chunks: list[str] = []

        # tool 완료 시 즉시 yield할 이벤트를 모아두는 큐
        # (동기 스트림 루프 안에서는 yield 불가하므로 큐에 쌓고 루프 밖에서 yield)
        pending_events: list[str] = []

        with client.messages.stream(
            model=settings.model_name,
            max_tokens=4096,
            system=ORCHESTRATOR_SYSTEM_PROMPT,
            tools=TOOL_DEFINITIONS,
            messages=all_messages,
        ) as stream:
            current_tool: dict | None = None

            for event in stream:
                etype = event.type

                if etype == "content_block_start":
                    block = event.content_block
                    if block.type == "tool_use":
                        current_tool = {"id": block.id, "name": block.name, "input_str": ""}
                    else:
                        current_tool = None

                elif etype == "content_block_delta":
                    delta = event.delta
                    if delta.type == "text_delta":
                        collected_text += delta.text
                        text_chunks.append(delta.text)
                    elif delta.type == "input_json_delta" and current_tool is not None:
                        current_tool["input_str"] += delta.partial_json

                elif etype == "content_block_stop":
                    if current_tool is not None:
                        collected_tool_uses.append(current_tool)

                        # tool이 하나 완성될 때마다 즉시 tool_call 이벤트 생성
                        try:
                            tool_input = json.loads(current_tool["input_str"] or "{}")
                        except json.JSONDecodeError:
                            tool_input = {}

                        if current_tool["name"] not in called_tools:
                            pending_events.append(
                                f"event: tool_call\ndata: {json.dumps({'tool': current_tool['name'], 'input': tool_input}, ensure_ascii=False)}\n\n"
                            )

                        current_tool = None

                elif etype == "message_delta":
                    stop_reason = getattr(event.delta, "stop_reason", None)

                # tool_call 이벤트가 쌓여 있으면 즉시 yield (사용자에게 하나씩 표시)
                while pending_events:
                    yield pending_events.pop(0)

        _log_response(
            "anthropic",
            text=collected_text,
            tool_calls=[{"name": t["name"]} for t in collected_tool_uses],
        )

        # tool 호출이 없으면 최종 응답 — 텍스트 전송 후 종료
        if not collected_tool_uses:
            for chunk in text_chunks:
                yield f"event: text\ndata: {json.dumps({'text': chunk}, ensure_ascii=False)}\n\n"
            break

        # tool_use 블록만으로 assistant 메시지 재구성 (텍스트 제외 → 다음 턴 중복 방지)
        assistant_content: list[dict] = []
        for t in collected_tool_uses:
            try:
                parsed_input = json.loads(t["input_str"] or "{}")
            except json.JSONDecodeError:
                parsed_input = {}
            assistant_content.append({
                "type": "tool_use",
                "id": t["id"],
                "name": t["name"],
                "input": parsed_input,
            })
        all_messages.append({"role": "assistant", "content": assistant_content})

        # tool 실행 및 결과 전송 — 하나씩 순차 실행하여 즉시 yield
        tool_results = []
        for t in collected_tool_uses:
            if t["name"] in called_tools:
                logger.warning("중복 tool 호출 스킵 (빈 결과 반환): %s", t["name"])
                tool_results.append({
                    "type": "tool_result",
                    "tool_use_id": t["id"],
                    "content": json.dumps({"notice": "already_called"}, ensure_ascii=False),
                })
                continue

            called_tools.add(t["name"])
            try:
                tool_input = json.loads(t["input_str"] or "{}")
            except json.JSONDecodeError:
                tool_input = {}

            result = _execute_tool(t["name"], tool_input)
            _log_tool(t["name"], tool_input, result)

            yield f"event: tool_result\ndata: {json.dumps({'tool': t['name'], 'result': json.loads(result)}, ensure_ascii=False)}\n\n"

            tool_results.append({
                "type": "tool_result",
                "tool_use_id": t["id"],
                "content": result,
            })

        all_messages.append({"role": "user", "content": tool_results})

    yield f"event: done\ndata: {json.dumps({'status': 'complete'})}\n\n"


async def _chat_stream_ollama(
    all_messages: list[dict],
    settings,
) -> AsyncGenerator[str, None]:
    client = OpenAI(
        base_url=f"{settings.ollama_base_url}/v1",
        api_key="ollama",
    )
    openai_tools = _anthropic_to_openai_tools(TOOL_DEFINITIONS)

    # system 메시지를 맨 앞에 삽입
    messages_with_system = [
        {"role": "system", "content": ORCHESTRATOR_SYSTEM_PROMPT}
    ] + all_messages

    while True:
        _log_request("ollama", settings.ollama_model, messages_with_system)

        response = client.chat.completions.create(
            model=settings.ollama_model,
            max_tokens=4096,
            tools=openai_tools,
            messages=messages_with_system,
        )

        choice = response.choices[0]
        tool_calls = choice.message.tool_calls or []
        text_content = choice.message.content or ""

        _log_response(
            "ollama",
            text=text_content,
            tool_calls=[{"name": tc.function.name, "arguments": tc.function.arguments} for tc in tool_calls],
        )

        if text_content:
            yield f"event: text\ndata: {json.dumps({'text': text_content}, ensure_ascii=False)}\n\n"

        if not tool_calls:
            break

        # assistant 메시지를 히스토리에 추가
        messages_with_system.append({
            "role": "assistant",
            "content": text_content,
            "tool_calls": [
                {
                    "id": tc.id,
                    "type": "function",
                    "function": {"name": tc.function.name, "arguments": tc.function.arguments},
                }
                for tc in tool_calls
            ],
        })

        # 각 tool 호출 실행
        for tc in tool_calls:
            try:
                tool_input = json.loads(tc.function.arguments)
            except json.JSONDecodeError:
                tool_input = {}

            yield f"event: tool_call\ndata: {json.dumps({'tool': tc.function.name, 'input': tool_input}, ensure_ascii=False)}\n\n"

            result = _execute_tool(tc.function.name, tool_input)
            _log_tool(tc.function.name, tool_input, result)

            yield f"event: tool_result\ndata: {json.dumps({'tool': tc.function.name, 'result': json.loads(result)}, ensure_ascii=False)}\n\n"

            messages_with_system.append({
                "role": "tool",
                "tool_call_id": tc.id,
                "content": result,
            })

    yield f"event: done\ndata: {json.dumps({'status': 'complete'})}\n\n"
