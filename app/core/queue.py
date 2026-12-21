
import logging

from arq import create_pool
from arq.connections import RedisSettings
from redis.exceptions import RedisError

from app.core.config import settings

logger = logging.getLogger(__name__)

redis_pool = None


async def connect_queue():
    global redis_pool
    try:
        redis_pool = await create_pool(
            RedisSettings(
                host=settings.REDIS_HOST,
                port=6379,
            )
        )
    except RedisError:
        redis_pool = None
        logger.exception("Could not connect to Redis; outbox events remain pending")


async def close_queue():
    global redis_pool
    if redis_pool:
        try:
            await redis_pool.aclose()
        except RedisError:
            logger.exception("Could not close the Redis queue cleanly")
        redis_pool = None


async def enqueue_outbox_event(event_id: int) -> None:
    if redis_pool is None:
        logger.warning("Redis queue is unavailable; outbox event %s remains pending", event_id)
        return

    try:
        await redis_pool.enqueue_job(
            "process_outbox_event",
            event_id,
            _job_id=f"outbox-{event_id}",
        )
    except RedisError:
        logger.exception("Could not enqueue outbox event %s; it remains pending", event_id)
