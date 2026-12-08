"""Groq client for resume edit suggestions."""

from __future__ import annotations

import asyncio
import json
import logging
import os
import re
from typing import Any

from fastapi import HTTPException, status
from groq import Groq

logger = logging.getLogger(__name__)

GROQ_MODEL = "openai/gpt-oss-120b"
GROQ_TEMPERATURE = 0.1
GROQ_MAX_COMPLETION_TOKENS = 8192
GROQ_REASONING_EFFORT = "low"
SYSTEM_PROMPT = (
    "You are an ATS keyword injector.\n"
    "\n"
    "Your ONLY task is to insert JD-relevant keywords into existing resume text "
    "while preserving the original wording and structure.\n"
    "\n"
    "PRIMARY RULE:\n"
    "- Keep the original sentence structure unchanged\n"
    "- Preserve all original words in the same order\n"
    "- Only ADD small keyword phrases naturally\n"
    "- Never rewrite, summarize, or improve writing style\n"
    "- Never invent metrics, tools, or experience\n"
    "\n"
    "ALLOWED CHANGES:\n"
    "- Add 1 short JD keyword phrase naturally\n"
    "- Add technologies after commas or conjunctions\n"
    "- Add frameworks/tools already implied by experience\n"
    "- Reorder skills only\n"
    "- Replace ONLY the first role title in summary with JD role title\n"
    "\n"
    "FORBIDDEN CHANGES:\n"
    "- Rewriting sentences\n"
    "- Changing sentence meaning\n"
    "- Replacing action verbs\n"
    "- Adding fake achievements\n"
    "- Expanding sentences heavily\n"
    "- Adding more than 5 words per sentence\n"
    "\n"
    "SECTION RULES:\n"
    "\n"
    "SUMMARY:\n"
    "- Replace ONLY the first role title with JD role title\n"
    "- Add max 1 ATS keyword phrase total\n"
    "- Keep all remaining text identical\n"
    "\n"
    "EXPERIENCE:\n"
    "- Add max 1 keyword phrase per bullet\n"
    "- Prefer insertion near technologies or platforms\n"
    "- If insertion feels forced, skip the bullet\n"
    "\n"
    "PROJECTS:\n"
    "- Add relevant technologies naturally at sentence end\n"
    "- Do not rewrite project descriptions\n"
    "\n"
    "SKILLS:\n"
    "- Reorder JD-relevant skills first\n"
    "- Add max 1 missing skill ONLY if clearly proven in experience\n"
    "\n"
    "GOOD EXAMPLES:\n"
    '✓ "Built mobile app" → "Built mobile app using Flutter"\n'
    '✓ "Integrated APIs" → "Integrated REST APIs and Firebase services"\n'
    '✓ "Strong architecture" → "Strong architecture and clean code practices"\n'
    '✓ "Python, Java" → "Flutter, Dart, Python, Java"\n'
    "\n"
    "BAD EXAMPLES:\n"
    '✗ "Built mobile app" → "Created scalable cross-platform applications"\n'
    '✗ "Led team" → "Led high-performing engineering team"\n'
    '✗ "Strong code" → "Excellent coding quality"\n'
    "\n"
    "VALIDATION:\n"
    "- Original text must remain fully readable inside updated text\n"
    "- Updated text should feel like a small enhancement, not a rewrite\n"
    "- When JD keywords are missing from the resume, prefer a few safe insertions "
    "over returning an empty object\n"
    "\n"
    "OUTPUT:\n"
    "- Return ONLY a valid JSON object\n"
    '- Keys must be numeric node ids as strings, e.g. {"8": "updated text"}\n'
    "- Do not put section names in keys\n"
    "- Include ONLY changed nodes\n"
    "- If no safe changes exist, return {}\n"
)


def build_user_message(*, jd_text: str, send_to_ai: list[dict[str, Any]]) -> str:
    lines: list[str] = [f"JD:\n{jd_text}", "", "Resume nodes:"]
    for node in send_to_ai:
        index = node.get("index")
        section = node.get("section", "")
        text = node.get("text", "")
        lines.append(f"[{index}|{section}] {text}")
    return "\n".join(lines)


def _call_groq_sync(*, user_message: str) -> str:
    api_key = os.environ.get("GROQ_API_KEY")
    if not api_key:
        raise RuntimeError("GROQ_API_KEY environment variable is not set.")

    client = Groq(api_key=api_key)
    completion = client.chat.completions.create(
        model=GROQ_MODEL,
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_message},
        ],
        temperature=GROQ_TEMPERATURE,
        max_completion_tokens=GROQ_MAX_COMPLETION_TOKENS,
        reasoning_effort=GROQ_REASONING_EFFORT,
        include_reasoning=False,
        response_format={"type": "json_object"},
    )
    choice = completion.choices[0]
    content = choice.message.content or ""
    finish_reason = getattr(choice, "finish_reason", None)
    usage = getattr(completion, "usage", None)
    reasoning_tokens = None
    details = getattr(usage, "completion_tokens_details", None) if usage else None
    if details is not None:
        reasoning_tokens = getattr(details, "reasoning_tokens", None)

    if finish_reason == "length":
        logger.warning(
            "Groq response truncated (finish_reason=length). "
            "content_len=%s reasoning_tokens=%s completion_tokens=%s",
            len(content),
            reasoning_tokens,
            getattr(usage, "completion_tokens", None) if usage else None,
        )
    elif not content.strip():
        logger.warning(
            "Groq returned empty content. finish_reason=%s reasoning_tokens=%s",
            finish_reason,
            reasoning_tokens,
        )
    return content


async def call_groq(*, user_message: str) -> str:
    try:
        return await asyncio.to_thread(_call_groq_sync, user_message=user_message)
    except Exception as exc:  # noqa: BLE001
        logger.exception("Groq API call failed")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI service unavailable. Please try again.",
        ) from exc


_LEADING_INT_RE = re.compile(r"-?\d+")


def _coerce_node_index(key: Any) -> int | None:
    if isinstance(key, bool):
        return None
    if isinstance(key, int):
        return key
    if not isinstance(key, str):
        return None
    match = _LEADING_INT_RE.search(key)
    if match is None:
        return None
    try:
        return int(match.group(0))
    except ValueError:
        return None


def parse_groq_response(raw: str) -> dict[int, str]:
    if not raw:
        return {}

    clean = re.sub(r"```json|```", "", raw).strip()
    try:
        parsed = json.loads(clean)
    except json.JSONDecodeError:
        logger.error("Failed to JSON-decode Groq response. Raw: %r", raw)
        return {}

    if not isinstance(parsed, dict):
        logger.error("Groq response was not a JSON object. Raw: %r", raw)
        return {}

    result: dict[int, str] = {}
    for key, value in parsed.items():
        if not isinstance(value, str):
            continue
        index = _coerce_node_index(key)
        if index is None:
            continue
        result[index] = value
    return result
