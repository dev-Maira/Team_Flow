from fastapi import FastAPI
from app.api import auth,workspace,task,notification,webhook,dashboard
from contextlib import asynccontextmanager
from app.core.queue import connect_queue, close_queue
from pathlib import Path
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware

@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_queue()
    yield
    await close_queue()


app = FastAPI(lifespan=lifespan,title="TeamFlow")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
    "https://team-flow-five-murex.vercel.app",
    "https://team-flow-euchk1viv-mairafaisal55-2685s-projects.vercel.app",
],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/auth", tags=["Auth"])
app.include_router(workspace.router, prefix="/workspace", tags=["WorkSpace"])
app.include_router(dashboard.router, prefix="/dashboard", tags=["Dashboard"])
app.include_router(task.router, prefix="/task", tags=["Task"])
app.include_router(notification.router, prefix="/notification", tags=["Notification"])
app.include_router(webhook.router, prefix="/webhook", tags=["Webhook"])

# Serve the lightweight browser UI on the API origin.
app.mount("/ui", StaticFiles(directory=Path(__file__).resolve().parent.parent / "frontend", html=True), name="ui")
