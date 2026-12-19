from arq.connections import RedisSettings
import resend
from app.core.config import settings
import httpx
from arq import Retry

async def send_assignment_email(ctx, email: str, task_title: str):
    resend.api_key = settings.RESEND_API_KEY

    params = {
        "from": "TeamFlow <onboarding@resend.dev>",
        "to": [email],
        "subject": "You've been assigned a task",
        "html": f"""
            <h2>New task assigned</h2>
            <p>You have been assigned a new task:</p>
            <h3>{task_title}</h3>
        """,
    }

    resend.Emails.send(params)

async def send_webhook(
    ctx,
    webhook_url: str,
    event: str,
    payload: dict,
):
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            response = await client.post(
                webhook_url,
                json={
                    "event": event,
                    "data": payload,
                },
            )

            response.raise_for_status()

    except httpx.HTTPError as exc:
        raise Retry(defer=10) from exc
    
class WorkerSettings:
    functions = [
        send_assignment_email,
        send_webhook,
    ]

    max_tries = 3

    redis_settings = RedisSettings(
        host="localhost",
        port=6379,
    )