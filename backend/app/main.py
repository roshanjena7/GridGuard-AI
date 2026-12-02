
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.power import router as power_router
from app.core.database import initialize_database


# Initialize GridGuard AI
app = FastAPI(

    title="GridGuard AI",
    description="AI-Powered Power Grid Fault Detection and Analysis Platform",
    version="1.0.0"
)
@app.on_event("startup")
def startup_event():
    initialize_database()


# Allow React frontend to communicate with backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Register Power System Analysis API
app.include_router(power_router)


# Home endpoint
@app.get("/")
def home():
    return {
        "project": "GridGuard AI",
        "description": "Power Grid Fault Detection and Analysis",
        "status": "Online",
        "version": "1.0.0"
    }


# Health check endpoint
@app.get("/api/health")
def health_check():
    return {
        "status": "Healthy",
        "backend": "Running",
        "electrical_engine": "Ready",
        "ai_engine": "Initializing"
    }


# Project information endpoint
@app.get("/api/system-info")
def system_info():
    return {
        "system": "GridGuard AI",
        "domain": "Electrical Power Systems",
        "modules": [
            "Power Flow Analysis",
            "Fault Detection",
            "Fault Classification",
            "Power Quality Analysis"
        ],
        "technology": {
            "backend": "FastAPI",
            "engineering": "Python, NumPy, SciPy",
            "machine_learning": "Scikit-learn",
            "frontend": "React"
        }
    }
