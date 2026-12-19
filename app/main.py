from fastapi import FastAPI
from app.api import auth,workspace,task,notification,webhook
from contextlib import asynccontextmanager
from app.core.queue import connect_queue, close_queue


@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_queue()
    yield
    await close_queue()


app = FastAPI(lifespan=lifespan,title="TeamFlow")


app.include_router(auth.router, prefix="/auth", tags=["Auth"])
app.include_router(workspace.router, prefix="/workspace", tags=["WorkSpace"])
app.include_router(task.router, prefix="/task", tags=["Task"])
app.include_router(notification.router, prefix="/notification", tags=["Notification"])
app.include_router(webhook.router, prefix="/webhook", tags=["Webhook"])
