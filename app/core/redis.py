#redis is used where we want Repeated data + speed ki need

from app.core.config import settings
import redis.asyncio as redis

redis_client = redis.Redis(
    host=settings.REDIS_HOST,
    port=6379,
    decode_responses=True
)

async def close_redis():
    await redis_client.aclose()