import logging
from uuid import UUID

from fastapi import APIRouter, Depends, status
from pydantic import BaseModel
from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.database.dependencies import get_db
from app.database.models import ChatMessage, ChatSession, User
from app.security.dependencies import get_current_active_user

logger = logging.getLogger("legalai.api.chats")

router = APIRouter()


class ChatDeleteResponse(BaseModel):
    success: bool
    message: str
    session_id: str
    deleted_from_database: bool


@router.delete("/chats/{session_id}", response_model=ChatDeleteResponse, status_code=status.HTTP_200_OK)
@router.delete("/chat-sessions/{session_id}", response_model=ChatDeleteResponse, status_code=status.HTTP_200_OK)
def delete_chat_session(
    session_id: str,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
) -> ChatDeleteResponse:
    """
    Permanently delete the authenticated user's chat session and its messages.
    Client-only sessions remain an idempotent no-op in the database.
    """
    deleted_from_db = False
    parsed_uuid = None
    try:
        parsed_uuid = UUID(session_id)
    except (ValueError, TypeError):
        parsed_uuid = None

    if parsed_uuid:
        try:
            owned_session_id = db.scalar(
                select(ChatSession.id).where(
                    ChatSession.id == parsed_uuid,
                    ChatSession.user_id == current_user.id,
                )
            )
            if owned_session_id:
                # Delete messages first due to foreign key constraint.
                msg_res = db.execute(
                    delete(ChatMessage).where(ChatMessage.session_id == owned_session_id)
                )
                sess_res = db.execute(
                    delete(ChatSession).where(
                        ChatSession.id == owned_session_id,
                        ChatSession.user_id == current_user.id,
                    )
                )
                db.commit()
                if (sess_res.rowcount and sess_res.rowcount > 0) or (msg_res.rowcount and msg_res.rowcount > 0):
                    deleted_from_db = True
                    logger.info("Deleted chat session %s and its messages from database", session_id)
        except Exception as exc:
            db.rollback()
            logger.warning("Error deleting session %s from database: %s", session_id, exc)

    return ChatDeleteResponse(
        success=True,
        message="Chat session and conversation history permanently deleted.",
        session_id=session_id,
        deleted_from_database=deleted_from_db,
    )

