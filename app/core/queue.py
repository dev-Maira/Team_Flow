
from arq import create_pool
from arq.connections import RedisSettings
from app.core.config import settings

redis_pool = None


async def connect_queue():
    global redis_pool
    redis_pool = await create_pool(
        RedisSettings(
            host=settings.REDIS_HOST,
            port=6379,
        )
    )


async def close_queue():
    global redis_pool
    if redis_pool:
        await redis_pool.aclose()
        redis_pool = None
