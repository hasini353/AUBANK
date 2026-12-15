"""TTL-backed multi-turn session store (SQLite locally, DynamoDB TTL in AWS)."""

from __future__ import annotations

import json
import sqlite3
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Protocol


@dataclass
class SessionTurn:
    role: str
    query: str
    category: str
    product_tags: list[str] = field(default_factory=list)


@dataclass
class SessionState:
    conversation_id: str
    last_category: str = ""
    last_product_tags: list[str] = field(default_factory=list)
    last_topic_summary: str = ""
    turns: list[SessionTurn] = field(default_factory=list)


class SessionStore(Protocol):
    def get(self, conversation_id: str) -> SessionState: ...
    def save(self, state: SessionState) -> None: ...
    def delete(self, conversation_id: str) -> None: ...


class SqliteSessionStore:
    """Zero-cost persistent session store with automatic TTL expiration."""

    def __init__(self, sqlite_path: str, ttl_seconds: int = 1800) -> None:
        self._db_path = Path(sqlite_path)
        self._db_path.parent.mkdir(parents=True, exist_ok=True)
        self._ttl = ttl_seconds
        with sqlite3.connect(self._db_path) as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS sessions (
                    conversation_id TEXT PRIMARY KEY,
                    payload_json TEXT NOT NULL,
                    expires_at INTEGER NOT NULL
                )
                """
            )
            conn.commit()

    def get(self, conversation_id: str) -> SessionState:
        now = int(time.time())
        with sqlite3.connect(self._db_path) as conn:
            conn.execute("DELETE FROM sessions WHERE expires_at < ?", (now,))
            row = conn.execute(
                "SELECT payload_json FROM sessions WHERE conversation_id = ?",
                (conversation_id,),
            ).fetchone()
            conn.commit()
        if not row:
            return SessionState(conversation_id=conversation_id)
        data = json.loads(row[0])
        turns = [SessionTurn(**t) for t in data.get("turns", [])]
        return SessionState(
            conversation_id=conversation_id,
            last_category=data.get("last_category", ""),
            last_product_tags=data.get("last_product_tags", []),
            last_topic_summary=data.get("last_topic_summary", ""),
            turns=turns,
        )

    def save(self, state: SessionState) -> None:
        expires_at = int(time.time()) + self._ttl
        payload = {
            "last_category": state.last_category,
            "last_product_tags": state.last_product_tags,
            "last_topic_summary": state.last_topic_summary,
            "turns": [
                {
                    "role": t.role,
                    "query": t.query,
                    "category": t.category,
                    "product_tags": t.product_tags,
                }
                for t in state.turns[-10:]
            ],
        }
        with sqlite3.connect(self._db_path) as conn:
            conn.execute(
                """
                INSERT OR REPLACE INTO sessions (conversation_id, payload_json, expires_at)
                VALUES (?, ?, ?)
                """,
                (state.conversation_id, json.dumps(payload), expires_at),
            )
            conn.commit()

    def delete(self, conversation_id: str) -> None:
        with sqlite3.connect(self._db_path) as conn:
            conn.execute(
                "DELETE FROM sessions WHERE conversation_id = ?",
                (conversation_id,),
            )
            conn.commit()


class DynamoDBSessionStore:
    """AWS DynamoDB session store leveraging native DynamoDB TTL attribute."""

    def __init__(self, table_name: str, region: str = "ap-south-1", ttl_seconds: int = 1800) -> None:
        import boto3  # type: ignore[import-untyped]

        self._ttl = ttl_seconds
        self._table = boto3.resource("dynamodb", region_name=region).Table(table_name)

    def get(self, conversation_id: str) -> SessionState:
        resp = self._table.get_item(Key={"conversation_id": conversation_id})
        item = resp.get("Item")
        if not item or int(item.get("expires_at", 0)) < int(time.time()):
            return SessionState(conversation_id=conversation_id)
        data = json.loads(item["payload_json"])
        turns = [SessionTurn(**t) for t in data.get("turns", [])]
        return SessionState(
            conversation_id=conversation_id,
            last_category=data.get("last_category", ""),
            last_product_tags=data.get("last_product_tags", []),
            last_topic_summary=data.get("last_topic_summary", ""),
            turns=turns,
        )

    def save(self, state: SessionState) -> None:
        expires_at = int(time.time()) + self._ttl
        payload = {
            "last_category": state.last_category,
            "last_product_tags": state.last_product_tags,
            "last_topic_summary": state.last_topic_summary,
            "turns": [
                {
                    "role": t.role,
                    "query": t.query,
                    "category": t.category,
                    "product_tags": t.product_tags,
                }
                for t in state.turns[-10:]
            ],
        }
        self._table.put_item(
            Item={
                "conversation_id": state.conversation_id,
                "payload_json": json.dumps(payload),
                "expires_at": expires_at,
            }
        )

    def delete(self, conversation_id: str) -> None:
        self._table.delete_item(Key={"conversation_id": conversation_id})
