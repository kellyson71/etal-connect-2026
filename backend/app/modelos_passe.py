"""Etapas temporárias da entrada por OAuth."""
from datetime import datetime

from sqlalchemy import JSON, String
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base


class Passe(Base):
    __tablename__ = 'passes'
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    finalidade: Mapped[str] = mapped_column(String(32))
    host: Mapped[str] = mapped_column(String(253))
    cookie_hash: Mapped[str | None] = mapped_column(String(64))
    expira_em: Mapped[datetime] = mapped_column(index=True)
    dados: Mapped[dict] = mapped_column(JSON)
