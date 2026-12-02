from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from prometheus_fastapi_instrumentator import Instrumentator

from app.config import settings
from app.database import Base, engine
from app import models  # noqa: F401
from app.routers import auth, projects, tasks

@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield

app = FastAPI(
    title="TaskFlow API",
    description="Cloud-native task management platform",
    version="1.0.0",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(auth.router)
app.include_router(projects.router)
app.include_router(tasks.router)

@app.get("/", tags=["System"])
def home():
    return {"message": "Welcome to TaskFlow API", "status": "running", "version": "1.0.0"}

@app.get("/health", tags=["System"])
def health_check():
    return {"status": "healthy", "service": "taskflow-backend"}

Instrumentator().instrument(app).expose(app, endpoint="/metrics", include_in_schema=False)
