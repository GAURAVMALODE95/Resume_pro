"""DOCX resume parser."""

from __future__ import annotations

import re
import zipfile
from io import BytesIO
from typing import Any

from lxml import etree

W = "http://schemas.openxmlformats.org/wordprocessingml/2006/main"

_P_TAG = f"{{{W}}}p"
_T_TAG = f"{{{W}}}t"
_PSTYLE_TAG = f"{{{W}}}pStyle"
_BOLD_TAG = f"{{{W}}}b"
_VAL_ATTR = f"{{{W}}}val"

SECTION_KEYWORDS: dict[str, tuple[str, ...]] = {
    "experience": (
        "experience",
        "work history",
        "work experience",
        "employment",
        "career",
        "professional experience",
        "internship",
        "internships",
    ),
    "education": ("education", "qualification", "academic", "degree"),
    "skills": (
        "skills",
        "technologies",
        "competencies",
        "tech stack",
        "technical skills",
        "core competencies",
        "tools",
    ),
    "summary": (
        "summary",
        "objective",
        "profile",
        "about",
        "overview",
        "professional summary",
    ),
    "projects": ("project", "projects", "portfolio", "personal projects"),
    "certifications": (
        "certifications",
        "certificates",
        "achievements",
        "awards",
    ),
}

ALWAYS_LOCKED_SECTIONS: frozenset[str] = frozenset(
    {"header", "education", "certifications"}
)
AI_SECTIONS: frozenset[str] = frozenset(
    {"summary", "experience", "projects", "skills"}
)

_YEAR_PATTERN = re.compile(r"\b(19|20)\d{2}\b")
_MONTH_PATTERN = re.compile(
    r"\b(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec|"
    r"january|february|march|april|june|july|august|"
    r"september|october|november|december)\b",
    re.IGNORECASE,
)

_HEADING_TEXT_LIMIT = 50
_LOCKED_WORD_LIMIT = 4
_DATE_LINE_WORD_LIMIT = 14


def _matches_section_keyword(text: str) -> bool:
    text_lower = text.lower().strip().rstrip(":")
    if len(text_lower) > _HEADING_TEXT_LIMIT:
        return False
    for keywords in SECTION_KEYWORDS.values():
        for keyword in keywords:
            if keyword in text_lower:
                return True
    return False


def _is_title_like_content(text: str) -> bool:
    stripped = text.strip()
    if len(stripped) > _HEADING_TEXT_LIMIT:
        return True
    if stripped.count(",") >= 2:
        return True
    if stripped.count(".") >= 2:
        return True
    if "http://" in stripped.lower() or "https://" in stripped.lower():
        return True
    if "@" in stripped:
        return True
    return False


def _section_from_title_text(text: str) -> str | None:
    stripped = text.strip()
    if not stripped or _is_title_like_content(stripped):
        return None

    lower = stripped.lower().rstrip(":").strip()
    for section, keywords in SECTION_KEYWORDS.items():
        for keyword in keywords:
            if lower == keyword:
                return section
            compact = lower.replace(" ", "")
            if compact == keyword.replace(" ", ""):
                return section

    letters = [c for c in stripped if c.isalpha()]
    if letters and stripped.upper() == stripped and len(stripped.split()) <= 6:
        detected = detect_section(stripped, "header")
        if detected != "header":
            return detected

    return None


def is_section_heading_text(para_text: str) -> bool:
    return _section_from_title_text(para_text) is not None


def is_heading(paragraph: etree._Element, para_text: str) -> bool:
    pStyle = paragraph.find(f".//{_PSTYLE_TAG}")
    if pStyle is not None:
        val = (pStyle.get(_VAL_ATTR) or "").lower()
        if "heading" in val or "title" in val:
            return True

    if (
        paragraph.find(f".//{_BOLD_TAG}") is not None
        and len(para_text) < _HEADING_TEXT_LIMIT
    ):
        return True

    if is_section_heading_text(para_text):
        return True

    stripped = para_text.strip()
    if len(stripped) < _HEADING_TEXT_LIMIT and stripped.endswith(":"):
        if not _is_title_like_content(stripped):
            return True

    return False


def detect_section(text: str, current_section: str) -> str:
    text_lower = text.lower()
    for section, keywords in SECTION_KEYWORDS.items():
        for keyword in keywords:
            if keyword in text_lower:
                return section
    return current_section


def _has_date_pattern(text: str) -> bool:
    return bool(_YEAR_PATTERN.search(text) or _MONTH_PATTERN.search(text))


def _is_date_only_line(para_text: str) -> bool:
    if not _has_date_pattern(para_text):
        return False
    return len(para_text.split()) <= _DATE_LINE_WORD_LIMIT


def _reassign_sections(nodes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    current_section = "header"
    reassigned: list[dict[str, Any]] = []

    for node in nodes:
        title_section = _section_from_title_text(node["text"])
        if title_section is not None:
            current_section = title_section
            reassigned.append(
                {
                    **node,
                    "section": current_section,
                    "type": "heading",
                    "locked": True,
                }
            )
            continue

        reassigned.append(
            {
                **node,
                "section": current_section,
                "type": "content",
                "locked": _is_locked_content(
                    section=current_section,
                    para_text=node["text"],
                ),
            }
        )

    return reassigned


def _is_locked_content(*, section: str, para_text: str) -> bool:
    if section in ALWAYS_LOCKED_SECTIONS:
        return True
    if section == "skills":
        return False
    if len(para_text.split()) <= _LOCKED_WORD_LIMIT:
        return True
    if _is_date_only_line(para_text):
        return True
    return False


def parse_docx(
    file_bytes: bytes,
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    with zipfile.ZipFile(BytesIO(file_bytes)) as zf:
        with zf.open("word/document.xml") as document_xml:
            xml_bytes = document_xml.read()

    tree = etree.fromstring(xml_bytes)
    paragraphs = tree.findall(f".//{_P_TAG}")

    all_nodes: list[dict[str, Any]] = []
    global_idx = 0
    current_section = "header"

    for paragraph in paragraphs:
        t_nodes = paragraph.findall(f".//{_T_TAG}")
        non_empty_text_count = sum(1 for t in t_nodes if t.text)
        para_text = "".join((t.text or "") for t in t_nodes).strip()

        if not para_text:
            continue

        all_indices = list(
            range(global_idx, global_idx + non_empty_text_count)
        )
        anchor_index = all_indices[0] if all_indices else global_idx
        global_idx += non_empty_text_count

        title_section = _section_from_title_text(para_text)
        if title_section is not None or is_heading(paragraph, para_text):
            current_section = title_section or detect_section(
                para_text, current_section
            )
            all_nodes.append(
                {
                    "index": anchor_index,
                    "all_indices": all_indices,
                    "text": para_text,
                    "section": current_section,
                    "type": "heading",
                    "locked": True,
                }
            )
            continue

        all_nodes.append(
            {
                "index": anchor_index,
                "all_indices": all_indices,
                "text": para_text,
                "section": current_section,
                "type": "content",
                "locked": _is_locked_content(
                    section=current_section, para_text=para_text
                ),
            }
        )

    all_nodes = _reassign_sections(all_nodes)

    send_to_ai = [
        node
        for node in all_nodes
        if not node["locked"] and node["section"] in AI_SECTIONS
    ]

    return all_nodes, send_to_ai
