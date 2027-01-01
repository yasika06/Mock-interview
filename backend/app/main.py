import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.core.database import create_tables
from app.api import auth, interviews, questions, analysis, face, reports


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    await create_tables()
    try:
        os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    except OSError as exc:
        print(f"[WARN] Could not create upload directory {settings.UPLOAD_DIR}: {exc}")
    print(f"[INFO] {settings.APP_NAME} started - DB tables created")
    yield
    # Shutdown
    print("[INFO] Application shutting down")


app = FastAPI(
    title=settings.APP_NAME,
    description="AI-Powered Mock Interview Platform API",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# CORS
cors_origins = [
    origin.strip()
    for origin in settings.FRONTEND_URL.split(",")
    if origin.strip()
]
cors_origins.extend([
    "https://mock-interview-kohl-psi.vercel.app",
    "http://localhost:3000",
    "http://localhost:5173",
])
app.add_middleware(
    CORSMiddleware,
    allow_origins=list(dict.fromkeys(cors_origins)),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(auth.router)
app.include_router(interviews.router)
app.include_router(questions.router)
app.include_router(analysis.router)
app.include_router(face.router)
app.include_router(reports.router)

# Static files for uploads
if os.path.exists(settings.UPLOAD_DIR):
    app.mount("/uploads", StaticFiles(directory=settings.UPLOAD_DIR), name="uploads")


@app.get("/")
async def root():
    return {
        "name": settings.APP_NAME,
        "version": "1.0.0",
        "status": "running",
        "docs": "/docs",
    }


@app.get("/health")
async def health():
    return {"status": "healthy"}
