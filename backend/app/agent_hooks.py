"""Strands hook that turns every real tool call into a visible trace event."""

from __future__ import annotations

import json
import time
from typing import Any

from strands.hooks import AfterToolCallEvent, BeforeToolCallEvent, HookProvider, HookRegistry

from .schemas import AgentTraceEvent


def _short(value: Any, limit: int = 60) -> str:
    text = value if isinstance(value, str) else json.dumps(value, ensure_ascii=False)
    return text if len(text) <= limit else text[: limit - 1] + "…"


def _summarize_input(tool_input: dict[str, Any]) -> str:
    parts = []
    for key, val in tool_input.items():
        if isinstance(val, str) and val.lstrip().startswith(("[", "{")):
            try:
                parsed = json.loads(val)
                val = f"{len(parsed)} items" if isinstance(parsed, list) else val
            except json.JSONDecodeError:
                pass
        parts.append(f"{key}={_short(val, 48)}")
    return ", ".join(parts)


def _summarize_result(result: dict[str, Any]) -> str:
    texts = [c.get("text", "") for c in result.get("content", []) if isinstance(c, dict)]
    blob = " ".join(texts)
    try:
        obs = json.loads(blob).get("visual_observations")
        if isinstance(obs, list):
            return f"returned {len(obs)} visual observations"
    except (json.JSONDecodeError, AttributeError):
        pass
    return f"returned {_short(blob, 80)}" if blob else "returned no content"


class ToolTraceHook(HookProvider):
    """Records tool name, arguments, result size and latency of each agent tool call."""

    def __init__(self, trace: Any, step_prefix: str = "4") -> None:
        self.trace = trace  # a _TraceLog (list with .append/.running)
        self.step_prefix = step_prefix
        self.calls = 0
        self._started: dict[str, float] = {}

    def register_hooks(self, registry: HookRegistry, **_: Any) -> None:
        registry.add_callback(BeforeToolCallEvent, self.before)
        registry.add_callback(AfterToolCallEvent, self.after)

    def _step(self, name: str) -> str:
        return f"{self.step_prefix}.{self.calls} Agent tool call: {name}"

    def before(self, event: BeforeToolCallEvent) -> None:
        self.calls += 1
        self._started[str(event.tool_use.get("toolUseId", ""))] = time.perf_counter()
        name = event.tool_use.get("name", "tool")
        self.trace.running(self._step(name), "Strands Agents", f"Calling {name}({_summarize_input(event.tool_use.get('input', {}))})")

    def after(self, event: AfterToolCallEvent) -> None:
        started = self._started.pop(str(event.tool_use.get("toolUseId", "")), time.perf_counter())
        name = event.tool_use.get("name", "tool")
        failed = event.exception is not None or event.result.get("status") == "error"
        summary = (
            f"{name} failed: {event.exception or _summarize_result(event.result)}"
            if failed
            else f"{name}({_summarize_input(event.tool_use.get('input', {}))}) {_summarize_result(event.result)}"
        )
        self.trace.append(
            AgentTraceEvent(
                step=self._step(name),
                service="Strands Agents",
                status="error" if failed else "completed",
                duration_ms=int((time.perf_counter() - started) * 1000),
                summary=summary,
            )
        )
