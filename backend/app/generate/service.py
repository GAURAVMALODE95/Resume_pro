"""Generate endpoint orchestration."""

from __future__ import annotations

import logging
from typing import Any

from fastapi import HTTPException, status
from firebase_admin import firestore

from app.core.config import get_settings
from app.core.firebase import get_firestore_client
from app.generate.ai import build_user_message, call_groq, parse_groq_response

logger = logging.getLogger(__name__)

JD_REQUESTS_COLLECTION = "jd_requests"


def _load_send_to_ai(user_id: str) -> list[dict[str, Any]]:
    collection_name = get_settings().firebase_resumes_collection
    try:
        snapshot = (
            get_firestore_client()
            .collection(collection_name)
            .document(user_id)
            .get()
        )
    except Exception as exc:  # noqa: BLE001
        logger.exception(
            "Failed to read resume from Firestore for user_id=%s", user_id
        )
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume not found. Please upload first.",
        ) from exc

    if not snapshot.exists:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume not found. Please upload first.",
        )

    data = snapshot.to_dict() or {}
    send_to_ai = data.get("send_to_ai") or []
    if not send_to_ai:
        all_nodes = data.get("all_nodes") or []
        if not all_nodes:
            detail = (
                "Could not read text from your resume. Re-upload a standard "
                "Word DOCX (not a scanned PDF)."
            )
        else:
            detail = (
                "No editable resume sections found. Re-upload a DOCX with "
                "clear headings (Summary, Experience, Skills, Projects) and "
                "full bullet points—contact lines, short phrases, and "
                "date-only lines are not sent to the AI."
            )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=detail,
        )
    return send_to_ai


def _build_changes_list(
    *,
    ai_result: dict[int, str],
    send_to_ai: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    changes: list[dict[str, Any]] = []
    node_map = {node["index"]: node for node in send_to_ai if "index" in node}

    for index, suggested_text in ai_result.items():
        node = node_map.get(index)
        if node is None:
            continue

        original_text = node.get("text", "")
        cleaned_suggested = (suggested_text or "").strip()
        if cleaned_suggested == original_text.strip():
            continue

        changes.append(
            {
                "index": index,
                "all_indices": node.get("all_indices", [index]),
                "section": node.get("section", ""),
                "original": original_text,
                "suggested": cleaned_suggested,
            }
        )

    return changes


def _save_jd_request(
    *,
    user_id: str,
    jd_text: str,
    changes: list[dict[str, Any]],
) -> str:
    try:
        _, doc_ref = (
            get_firestore_client()
            .collection(JD_REQUESTS_COLLECTION)
            .add(
                {
                    "user_id": user_id,
                    "jd_text": jd_text,
                    "changes": changes,
                    "status": "pending_review",
                    "created_at": firestore.SERVER_TIMESTAMP,
                }
            )
        )
        return doc_ref.id
    except Exception:  # noqa: BLE001
        logger.exception(
            "Failed to save jd_request for user_id=%s", user_id
        )
        return ""


async def generate_resume_changes(
    *,
    user_id: str,
    jd_text: str,
) -> dict[str, Any]:
    send_to_ai = _load_send_to_ai(user_id)

    user_message = build_user_message(jd_text=jd_text, send_to_ai=send_to_ai)
    raw = await call_groq(user_message=user_message)
    ai_result = parse_groq_response(raw)

    changes = _build_changes_list(ai_result=ai_result, send_to_ai=send_to_ai)
    jd_request_id = _save_jd_request(
        user_id=user_id, jd_text=jd_text, changes=changes
    )

    return {"jd_request_id": jd_request_id, "changes": changes}
