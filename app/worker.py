import asyncio
import html
import logging

import httpx
import resend
from arq import Retry, cron
from arq.connections import RedisSettings
from redis.exceptions import RedisError
from resend.exceptions import ResendError
from sqlalchemy import select

from app.core.config import settings
from app.db.session import AsyncSessionLocal
from app.core.webhook import validate_webhook_url
from app.models.outbox import OutboxEvent

logger = logging.getLogger(__name__)


async def send_assignment_email(ctx, email: str, task_title: str):
    resend.api_key = settings.RESEND_API_KEY
    safe_title = html.escape(task_title)

    params = {
        "from": "TeamFlow <onboarding@resend.dev>",
        "to": [email],
        "subject": "You've been assigned a task",
        "html": f"""
            <h2>New task assigned</h2>
            <p>You have been assigned a new task:</p>
            <h3>{safe_title}</h3>
        """,
    }

    await asyncio.to_thread(resend.Emails.send, params)


async def send_webhook(
    ctx,
    webhook_url: str,
    event: str,
    payload: dict,
    delivery_id: int | None = None,
):
    await validate_webhook_url(webhook_url)

    headers = (
        {"Idempotency-Key": f"teamflow-outbox-{delivery_id}"}
        if delivery_id is not None
        else None
    )

    try:
        async with httpx.AsyncClient(
            timeout=10,
            follow_redirects=False,
            trust_env=False,
        ) as client:
            response = await client.post(
                webhook_url,
                json={
                    "event": event,
                    "data": payload,
                },
                headers=headers,
            )

            response.raise_for_status()

    except httpx.HTTPError as exc:
        raise Retry(defer=10) from exc


async def _record_outbox_failure(event_id: int, exc: Exception) -> None:
    async with AsyncSessionLocal() as db:
        event = await db.get(OutboxEvent, event_id)
        if event is not None:
            event.attempts += 1
            event.last_error = str(exc)[:1000]
            await db.commit()


async def process_outbox_event(ctx, event_id: int):
    async with AsyncSessionLocal() as db:
        event = await db.get(OutboxEvent, event_id)
        if event is None:
            return
        kind = event.kind
        payload = event.payload

    try:
        if kind == "webhook":
            await send_webhook(
                ctx,
                payload["url"],
                payload["event"],
                payload["payload"],
                delivery_id=event_id,
            )
        elif kind == "assignment_email":
            await send_assignment_email(
                ctx,
                payload["email"],
                payload["task_title"],
            )
        else:
            raise ValueError(f"Unknown outbox event kind: {kind}")
    except (httpx.HTTPError, Retry) as exc:
        await _record_outbox_failure(event_id, exc)
        if isinstance(exc, Retry):
            raise
        raise Retry(defer=10) from exc
    except (ResendError, RuntimeError) as exc:
        await _record_outbox_failure(event_id, exc)
        raise Retry(defer=10) from exc
    except (KeyError, ValueError) as exc:
        await _record_outbox_failure(event_id, exc)
        logger.error("Outbox event %s is invalid: %s", event_id, exc)
        raise

    async with AsyncSessionLocal() as db:
        event = await db.get(OutboxEvent, event_id)
        if event is not None:
            await db.delete(event)
            await db.commit()


async def dispatch_pending_outbox(ctx):
    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(OutboxEvent.id).order_by(OutboxEvent.id).limit(100)
        )
        event_ids = result.scalars().all()

    for event_id in event_ids:
        try:
            await ctx["redis"].enqueue_job(
                "process_outbox_event",
                event_id,
                _job_id=f"outbox-{event_id}",
            )
        except RedisError:
            logger.exception("Could not enqueue outbox event %s", event_id)
            break


class WorkerSettings:
    functions = [
        send_assignment_email,
        send_webhook,
        process_outbox_event,
    ]

    cron_jobs = [
        cron(dispatch_pending_outbox, second={0, 10, 20, 30, 40, 50}, run_at_startup=True)
    ]

    max_tries = 3

    redis_settings = RedisSettings(
        host=settings.REDIS_HOST,
        port=6379,
    )