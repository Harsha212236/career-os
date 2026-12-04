import json
import os
import time
from datetime import datetime, date, timedelta
from pathlib import Path
from typing import List
from urllib.request import Request, urlopen
from urllib.error import URLError, HTTPError
from urllib.parse import urlparse

import bcrypt
import jwt
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.requests import Request as StarletteRequest
from fastapi.responses import JSONResponse
from google import genai
from google.genai import types
from pydantic import BaseModel, Field
from sqlalchemy import Column, DateTime, Integer, String, Text, create_engine
from sqlalchemy.orm import Session, declarative_base, sessionmaker

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

# ---- Database (PostgreSQL on Render, SQLite fallback for local dev) ----
DATABASE_URL = os.getenv(
    "DATABASE_URL", f"sqlite:///{BASE_DIR / 'career_os.db'}"
)
_sqlite_fallback = DATABASE_URL.startswith("sqlite")
engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if _sqlite_fallback else {},
    pool_pre_ping=True,
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base = declarative_base()

# ---- Auth configuration (secure single-user login) ----
SECRET_KEY = os.getenv("SECRET_KEY", "change-me-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "10080"))
ADMIN_USERNAME = os.getenv("ADMIN_USERNAME", "admin")
ADMIN_PASSWORD = os.getenv("ADMIN_PASSWORD", "")
ADMIN_PASSWORD_HASH = os.getenv("ADMIN_PASSWORD_HASH", "")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(
            plain_password.encode("utf-8"), hashed_password.encode("utf-8")
        )
    except Exception:
        return False


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def create_access_token(subject: str) -> str:
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    return jwt.encode(
        {"sub": subject, "exp": expire}, SECRET_KEY, algorithm=ALGORITHM
    )


def decode_access_token(token: str):
    return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])


app = FastAPI(title="Career OS API")


def _cors_headers_for(request: StarletteRequest) -> dict:
    origin = request.headers.get("origin", "*")
    return {
        "access-control-allow-origin": origin,
        "access-control-allow-credentials": "true",
        "access-control-allow-methods": "*",
        "access-control-allow-headers": "*",
    }


# ---- Authentication middleware ----
_PUBLIC_PATHS = {"/", "/auth/login", "/auth/logout", "/favicon.ico"}


def _is_public_path(path: str) -> bool:
    if path in _PUBLIC_PATHS:
        return True
    return path.startswith("/docs") or path.startswith("/openapi") or path.startswith("/redoc")


@app.middleware("http")
async def auth_middleware(request: StarletteRequest, call_next):
    if _is_public_path(request.url.path):
        return await call_next(request)
    authorization = request.headers.get("authorization")
    if not authorization or not authorization.startswith("Bearer "):
        return JSONResponse(
            status_code=status.HTTP_401_UNAUTHORIZED,
            content={"detail": "Not authenticated"},
            headers=_cors_headers_for(request),
        )
    token = authorization.split(" ", 1)[1]
    try:
        decode_access_token(token)
    except Exception:
        return JSONResponse(
            status_code=status.HTTP_401_UNAUTHORIZED,
            content={"detail": "Invalid or expired token"},
            headers=_cors_headers_for(request),
        )
    return await call_next(request)


# ---- CORS (outermost so auth responses still receive CORS headers) ----
_cors_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class Profile(Base):
    __tablename__ = "profile"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, default="")
    college = Column(String, default="")
    degree = Column(String, default="")
    branch = Column(String, default="")
    year = Column(String, default="")
    cgpa = Column(String, default="")
    target_role = Column(String, default="")
    interests = Column(Text, default="")
    skills = Column(Text, default="[]")


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id = Column(Integer, primary_key=True, index=True)
    role = Column(String, nullable=False)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)




class Mission(Base):
    __tablename__ = "missions"

    id = Column(Integer, primary_key=True, index=True)
    week = Column(Integer, nullable=False)
    day = Column(Integer, nullable=False)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=False)
    deliverable = Column(Text, nullable=False)
    completed = Column(Integer, default=0, nullable=False)
    completed_at = Column(DateTime, nullable=True)


class Project(Base):
    __tablename__ = "projects"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(Text, default="")
    status = Column(String, default="planning", nullable=False)
    target_date = Column(String, default="")
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class ProjectMilestone(Base):
    __tablename__ = "project_milestones"

    id = Column(Integer, primary_key=True, index=True)
    project_id = Column(Integer, nullable=False, index=True)
    title = Column(String, nullable=False)
    completed = Column(Integer, default=0, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class WeeklyReview(Base):
    __tablename__ = "weekly_reviews"

    id = Column(Integer, primary_key=True, index=True)
    week_start = Column(String, nullable=False)
    week_end = Column(String, nullable=False)
    content = Column(Text, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class Resume(Base):
    __tablename__ = "resume"
    id = Column(Integer, primary_key=True, index=True)
    headline = Column(String, default="")
    summary = Column(Text, default="")
    education = Column(Text, default="")
    experience = Column(Text, default="")
    projects = Column(Text, default="")
    skills = Column(Text, default="")
    links = Column(Text, default="")
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class GitHubScan(Base):
    __tablename__ = "github_scans"
    id = Column(Integer, primary_key=True, index=True)
    repo_url = Column(String, nullable=False)
    full_name = Column(String, default="")
    report = Column(Text, nullable=False)
    scanned_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class Internship(Base):
    __tablename__ = "internships"
    id = Column(Integer, primary_key=True, index=True)
    company = Column(String, nullable=False)
    role = Column(String, nullable=False)
    location = Column(String, default="")
    url = Column(String, default="")
    applied_on = Column(String, default="")
    follow_up = Column(String, default="")
    status = Column(String, default="saved", nullable=False)
    notes = Column(Text, default="")
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


Base.metadata.create_all(bind=engine)

MISSION_PLAN = [
    (1, 1, "Python OOP foundations", "Review classes, objects, constructors, instance attributes and methods. Build a small Student class.", "A working Python file using a class and at least three objects."),
    (1, 2, "Inheritance and composition", "Practise inheritance, method overriding and composition. Choose composition when objects simply work together.", "A small class hierarchy with a short example demonstrating both concepts."),
    (1, 3, "Exceptions and file handling", "Practise try/except/else/finally, raising exceptions, and reading and writing text or JSON files.", "A script that safely saves and loads a small set of records."),
    (1, 4, "NumPy arrays", "Create arrays, inspect shape and dtype, use indexing, slicing, reshape and basic aggregation.", "A notebook or script containing 10 small array experiments."),
    (1, 5, "Vectorization and broadcasting", "Replace suitable Python loops with NumPy vectorized operations. Practise broadcasting and boolean masks.", "Five before/after examples comparing loop-based and vectorized calculations."),
    (1, 6, "Matrix operations", "Practise transpose, matrix multiplication, dot products, norms and solving a small linear system.", "A NumPy script demonstrating at least five matrix operations."),
    (1, 7, "Week 1 mini-project and review", "Build a small data-analysis script using NumPy. Review weak areas and write down what needs another pass.", "A documented NumPy mini-project pushed to GitHub."),
    (2, 1, "OpenCV setup and image basics", "Install OpenCV, load and display images, inspect dimensions and split image channels.", "A script that loads an image and reports its dimensions and channels."),
    (2, 2, "Color spaces", "Learn BGR, RGB and HSV. Convert images and inspect how color ranges change.", "A script that converts an image to HSV and saves the result."),
    (2, 3, "Thresholding and masks", "Practise binary thresholding, HSV range masks and morphological cleanup.", "A clean mask that isolates one chosen color in a sample image."),
    (2, 4, "Contours", "Find contours, filter by area, draw bounding boxes and calculate object centers.", "An image with the largest matching contour and its center marked."),
    (2, 5, "Webcam capture", "Read frames from a webcam, display them and handle exit and camera cleanup safely.", "A webcam preview script that exits cleanly."),
    (2, 6, "Color object tracking", "Combine HSV masking and contours to detect a colored object and calculate its center coordinates.", "A live color-tracking demo showing x and y coordinates."),
    (2, 7, "Week 2 review", "Test your tracker in different lighting and document failure cases and improvements.", "A short README with demo results and limitations."),
    (3, 1, "C++ syntax and compilation", "Practise variables, types, conditions, loops, functions and compiling a small program.", "A set of short C++ exercises in one repository."),
    (3, 2, "Pointers and references", "Understand addresses, pointers, references, nullptr and when to pass by reference.", "Small programs demonstrating pointer and reference behaviour."),
    (3, 3, "Memory and lifetime", "Learn stack versus heap, new/delete basics, scope and why modern C++ prefers safer ownership.", "A short program using std::unique_ptr and explaining object lifetime."),
    (3, 4, "Classes in C++", "Create classes with constructors, private members, public methods and const correctness.", "A small C++ class-based application."),
    (3, 5, "STL containers", "Practise vector, string, map, queue and stack, including common operations.", "A program using at least three STL containers."),
    (3, 6, "Data structures practice", "Implement a linked list and queue, then test edge cases such as empty and single-element inputs.", "Working linked-list and queue implementations."),
    (3, 7, "Week 3 review", "Solve a few C++ problems and explain pointers, references, classes and containers without notes.", "A GitHub repository with exercises and a clear README."),
    (4, 1, "Coordinate frames", "Review 2D and 3D coordinates, vectors, origins and coordinate-frame changes.", "Notes and a small Python example transforming points."),
    (4, 2, "2D rotation matrices", "Implement rotation matrices and rotate points by chosen angles.", "A script that rotates a set of 2D points."),
    (4, 3, "Translation and homogeneous transforms", "Combine rotation and translation using homogeneous transformation matrices.", "A script applying a sequence of 2D transforms."),
    (4, 4, "Basic robot kinematics", "Understand a differential-drive robot's wheel motion and simple forward kinematics.", "A small calculation of robot position change from wheel motion."),
    (4, 5, "Git branching workflow", "Practise status, add, commit, branch, merge and resolving a simple conflict.", "A repository showing a feature branch merged into main."),
    (4, 6, "GitHub repository polish", "Organise your Python, OpenCV and C++ work. Add meaningful README files and usage instructions.", "A clean public repository with setup and demo instructions."),
    (4, 7, "Four-week review and next plan", "Review completed work, identify gaps and plan the next phase: ROS 2, simulation and robotics foundations.", "A concise progress report and next-month learning plan."),
]


def seed_missions(db: Session):
    if db.query(Mission).count() == 0:
        for week, day, title, description, deliverable in MISSION_PLAN:
            db.add(Mission(
                week=week,
                day=day,
                title=title,
                description=description,
                deliverable=deliverable,
            ))
        db.commit()





class ProfileData(BaseModel):
    name: str = ""
    college: str = ""
    degree: str = ""
    branch: str = ""
    year: str = ""
    cgpa: str = ""
    target_role: str = ""
    interests: str = ""
    skills: List[str] = Field(default_factory=list)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)


class ProjectCreate(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=2000)
    target_date: str = ""


class ProjectUpdate(BaseModel):
    status: str | None = None
    target_date: str | None = None


class MilestoneCreate(BaseModel):
    title: str = Field(min_length=1, max_length=160)


class MilestoneUpdate(BaseModel):
    completed: bool



class ResumeData(BaseModel):
    headline: str = ""
    summary: str = ""
    education: str = ""
    experience: str = ""
    projects: str = ""
    skills: str = ""
    links: str = ""


class InternshipCreate(BaseModel):
    company: str = Field(min_length=1, max_length=120)
    role: str = Field(min_length=1, max_length=160)
    location: str = ""
    url: str = ""
    applied_on: str = ""
    follow_up: str = ""
    status: str = "saved"
    notes: str = ""


class InternshipUpdate(BaseModel):
    status: str | None = None
    follow_up: str | None = None
    notes: str | None = None

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def format_profile(profile):
    return {
        "name": profile.name or "",
        "college": profile.college or "",
        "degree": profile.degree or "",
        "branch": profile.branch or "",
        "year": profile.year or "",
        "cgpa": profile.cgpa or "",
        "target_role": profile.target_role or "",
        "interests": profile.interests or "",
        "skills": json.loads(profile.skills or "[]"),
    }


def format_message(message):
    return {
        "id": message.id,
        "role": message.role,
        "content": message.content,
        "created_at": message.created_at.isoformat() + "Z",
    }


def is_temporary_error(error):
    error_text = str(error).upper()
    return any(code in error_text for code in (
        "503",
        "UNAVAILABLE",
        "429",
        "RESOURCE_EXHAUSTED",
        "500",
        "INTERNAL",
        "TIMEOUT",
    ))


def generate_with_retry(client, model, contents, system_instruction, attempts=2):
    last_error = None

    for attempt in range(attempts):
        try:
            config_values = {
                "system_instruction": system_instruction,
                "max_output_tokens": 1200,
            }

            # Flash-Lite does not need custom sampling settings.
            if model != "gemini-3.5-flash-lite":
                config_values["temperature"] = 0.6

            response = client.models.generate_content(
                model=model,
                contents=contents,
                config=types.GenerateContentConfig(**config_values),
            )
            answer = (response.text or "").strip()
            if not answer:
                raise RuntimeError("Gemini returned an empty response.")
            return answer
        except Exception as exc:
            last_error = exc
            if not is_temporary_error(exc) or attempt == attempts - 1:
                raise
            time.sleep(2 ** attempt)

    raise last_error


@app.get("/")
def home():
    return {"message": "Career OS backend is running!"}


@app.post("/auth/login")
def login(data: dict):
    username = (data.get("username") or "").strip()
    password = data.get("password") or ""
    if not username or not password:
        raise HTTPException(status_code=400, detail="Username and password are required.")
    if not ADMIN_PASSWORD_HASH and not ADMIN_PASSWORD:
        raise HTTPException(
            status_code=503,
            detail="Admin login is not configured. Set ADMIN_PASSWORD or ADMIN_PASSWORD_HASH in the backend environment.",
        )
    if username != ADMIN_USERNAME:
        raise HTTPException(status_code=401, detail="Invalid credentials.")
    if ADMIN_PASSWORD_HASH and not verify_password(password, ADMIN_PASSWORD_HASH):
        raise HTTPException(status_code=401, detail="Invalid credentials.")
    if ADMIN_PASSWORD and not ADMIN_PASSWORD_HASH and password != ADMIN_PASSWORD:
        raise HTTPException(status_code=401, detail="Invalid credentials.")
    token = create_access_token(ADMIN_USERNAME)
    return {"access_token": token, "token_type": "bearer", "username": ADMIN_USERNAME}


@app.post("/auth/logout")
def logout():
    return {"message": "Logged out."}


@app.get("/auth/me")
def current_user():
    return {"username": ADMIN_USERNAME, "authenticated": True}


@app.get("/profile")
def get_profile(db: Session = Depends(get_db)):
    profile = db.query(Profile).first()
    if not profile:
        profile = Profile()
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return format_profile(profile)


@app.put("/profile")
def update_profile(data: ProfileData, db: Session = Depends(get_db)):
    profile = db.query(Profile).first()
    if not profile:
        profile = Profile()
        db.add(profile)

    profile.name = data.name
    profile.college = data.college
    profile.degree = data.degree
    profile.branch = data.branch
    profile.year = data.year
    profile.cgpa = data.cgpa
    profile.target_role = data.target_role
    profile.interests = data.interests
    profile.skills = json.dumps(data.skills)

    db.commit()
    db.refresh(profile)
    return {
        "message": "Profile saved successfully!",
        "profile": format_profile(profile),
    }




@app.get("/missions")
def get_missions(db: Session = Depends(get_db)):
    seed_missions(db)
    missions = db.query(Mission).order_by(Mission.week.asc(), Mission.day.asc()).all()
    return {
        "missions": [
            {
                "id": item.id,
                "week": item.week,
                "day": item.day,
                "title": item.title,
                "description": item.description,
                "deliverable": item.deliverable,
                "completed": bool(item.completed),
                "completed_at": item.completed_at.isoformat() if item.completed_at else None,
            }
            for item in missions
        ]
    }


@app.patch("/missions/{mission_id}")
def update_mission(mission_id: int, data: dict, db: Session = Depends(get_db)):
    mission = db.query(Mission).filter(Mission.id == mission_id).first()
    if not mission:
        raise HTTPException(status_code=404, detail="Mission not found.")
    completed = data.get("completed")
    if not isinstance(completed, bool):
        raise HTTPException(status_code=400, detail="completed must be true or false.")
    mission.completed = 1 if completed else 0
    mission.completed_at = datetime.utcnow() if completed else None
    db.commit()
    db.refresh(mission)
    return {"id": mission.id, "completed": bool(mission.completed)}


@app.get("/chat/history")
def get_chat_history(db: Session = Depends(get_db)):
    messages = (
        db.query(ChatMessage)
        .order_by(ChatMessage.id.asc())
        .all()
    )
    return {"messages": [format_message(message) for message in messages]}


@app.delete("/chat/history")
def clear_chat_history(db: Session = Depends(get_db)):
    db.query(ChatMessage).delete()
    db.commit()
    return {"message": "Chat history cleared."}


@app.post("/chat")
def send_chat_message(data: ChatRequest, db: Session = Depends(get_db)):
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Gemini API key is missing. Add GEMINI_API_KEY to backend/.env and restart the backend.",
        )

    user_message = data.message.strip()
    if not user_message:
        raise HTTPException(status_code=400, detail="Message cannot be empty.")

    profile = db.query(Profile).first()
    profile_context = (
        json.dumps(format_profile(profile), ensure_ascii=False, indent=2)
        if profile
        else "No career profile has been saved yet."
    )

    previous_messages = (
        db.query(ChatMessage)
        .order_by(ChatMessage.id.desc())
        .limit(20)
        .all()
    )
    previous_messages.reverse()

    contents = []
    for message in previous_messages:
        contents.append({
            "role": "model" if message.role == "assistant" else "user",
            "parts": [{"text": message.content}],
        })
    contents.append({"role": "user", "parts": [{"text": user_message}]})

    mission_rows = db.query(Mission).order_by(Mission.week.asc(), Mission.day.asc()).all()
    mission_context = "\n".join(
        f"Week {item.week}, Day {item.day}: {item.title} - {'Completed' if item.completed else 'Pending'}"
        for item in mission_rows
    ) or "No daily missions have been loaded yet."

    resume_record = db.query(Resume).first()
    resume_context = {key: getattr(resume_record, key) or "" for key in ["headline", "summary", "education", "experience", "projects", "skills", "links"]} if resume_record else {}
    application_context = [internship_payload(item) for item in db.query(Internship).order_by(Internship.created_at.desc()).limit(20).all()]
    github_context = [json.loads(item.report) for item in db.query(GitHubScan).order_by(GitHubScan.scanned_at.desc()).limit(5).all()]

    system_instruction = f"""
You are the AI Career Mentor inside Career OS.
Be practical, honest, specific, and concise. Do not flatter the user or invent
achievements, skills, experience, placement statistics, or opportunities.
Use the saved profile below when relevant. If information is missing, ask one
clear follow-up question or state the assumption. Give actionable steps and
explain trade-offs. The user is a student, so keep recommendations realistic
for their current level and resources. Do not claim to have checked live jobs,
GitHub activity, or external data unless a tool actually provided it.

SAVED CAREER PROFILE:
{profile_context}

CURRENT LEARNING ROADMAP AND MISSION STATUS:
{mission_context}

PROJECT CONTEXT:
{json.dumps([{"title": row.title, "status": row.status, "target_date": row.target_date, "milestones": [{"title": item.title, "completed": bool(item.completed)} for item in db.query(ProjectMilestone).filter(ProjectMilestone.project_id == row.id).all()]} for row in db.query(Project).all()], ensure_ascii=False)}
RESUME CONTEXT:
{json.dumps(resume_context, ensure_ascii=False)}
INTERNSHIP APPLICATIONS:
{json.dumps(application_context, ensure_ascii=False)}
RECENT PUBLIC GITHUB ANALYSES:
{json.dumps(github_context, ensure_ascii=False)}
Use this progress when recommending the next learning task. Do not ask the user to repeat completed missions. Be specific about project milestones and unfinished work when relevant.
"""

    client = genai.Client(api_key=api_key)
    answer = None
    errors = []

    model_chain = [
        "gemini-4-hydrogen",
        "gemini-3.8-flash",
        "gemini-3.5-flash-lite",
    ]

    for model in model_chain:
        try:
            answer = generate_with_retry(
                client,
                model,
                contents,
                system_instruction,
                attempts=2,
            )
            break
        except Exception as exc:
            errors.append(f"{model}: {str(exc)[:250]}")

    if not answer:
        error_details = " | ".join(errors)
        temporary_failure = any(
            any(code in detail.upper() for code in (
                "503", "UNAVAILABLE", "429", "RESOURCE_EXHAUSTED",
                "500", "INTERNAL", "TIMEOUT"
            ))
            for detail in errors
        )
        raise HTTPException(
            status_code=503 if temporary_failure else 502,
            detail=(
                "The AI mentor could not get a response from the available "
                "Gemini models. Please try again shortly. Details: "
                f"{error_details}"
            ),
        )

    db.add(ChatMessage(role="user", content=user_message))
    assistant_message = ChatMessage(role="assistant", content=answer)
    db.add(assistant_message)
    db.commit()
    db.refresh(assistant_message)

    return {
        "reply": answer,
        "message": format_message(assistant_message),
    }


# Career Growth Suite

def project_payload(project, db):
    milestones = db.query(ProjectMilestone).filter(ProjectMilestone.project_id == project.id).order_by(ProjectMilestone.id.asc()).all()
    done = sum(1 for item in milestones if item.completed)
    return {
        "id": project.id,
        "title": project.title,
        "description": project.description or "",
        "status": project.status,
        "target_date": project.target_date or "",
        "created_at": project.created_at.isoformat(),
        "milestones": [{"id": item.id, "title": item.title, "completed": bool(item.completed)} for item in milestones],
        "completed_milestones": done,
        "total_milestones": len(milestones),
        "progress": round(done / len(milestones) * 100) if milestones else 0,
    }


@app.get("/projects")
def get_projects(db: Session = Depends(get_db)):
    projects = db.query(Project).order_by(Project.created_at.desc()).all()
    return {"projects": [project_payload(item, db) for item in projects]}


@app.post("/projects")
def create_project(data: ProjectCreate, db: Session = Depends(get_db)):
    project = Project(title=data.title.strip(), description=data.description.strip(), target_date=data.target_date.strip())
    if not project.title:
        raise HTTPException(status_code=400, detail="Project title is required.")
    db.add(project)
    db.commit()
    db.refresh(project)
    return project_payload(project, db)


@app.patch("/projects/{project_id}")
def update_project(project_id: int, data: ProjectUpdate, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    if data.status is not None:
        if data.status not in ["planning", "active", "completed", "on_hold"]:
            raise HTTPException(status_code=400, detail="Invalid project status.")
        project.status = data.status
    if data.target_date is not None:
        project.target_date = data.target_date.strip()
    db.commit()
    db.refresh(project)
    return project_payload(project, db)


@app.delete("/projects/{project_id}")
def delete_project(project_id: int, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    db.query(ProjectMilestone).filter(ProjectMilestone.project_id == project_id).delete()
    db.delete(project)
    db.commit()
    return {"message": "Project deleted."}


@app.post("/projects/{project_id}/milestones")
def create_milestone(project_id: int, data: MilestoneCreate, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == project_id).first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    milestone = ProjectMilestone(project_id=project_id, title=data.title.strip())
    db.add(milestone)
    db.commit()
    db.refresh(milestone)
    return project_payload(project, db)


@app.patch("/projects/{project_id}/milestones/{milestone_id}")
def update_milestone(project_id: int, milestone_id: int, data: MilestoneUpdate, db: Session = Depends(get_db)):
    project = db.query(Project).filter(Project.id == project_id).first()
    milestone = db.query(ProjectMilestone).filter(ProjectMilestone.id == milestone_id, ProjectMilestone.project_id == project_id).first()
    if not project or not milestone:
        raise HTTPException(status_code=404, detail="Project or milestone not found.")
    milestone.completed = 1 if data.completed else 0
    db.commit()
    db.refresh(project)
    return project_payload(project, db)


def get_growth_context(db):
    profile = db.query(Profile).first()
    missions = db.query(Mission).order_by(Mission.week.asc(), Mission.day.asc()).all()
    projects = db.query(Project).order_by(Project.created_at.desc()).all()
    mission_done = sum(1 for item in missions if item.completed)
    today = date.today()
    week_start = date.fromordinal(today.toordinal() - today.weekday())
    week_end = date.fromordinal(week_start.toordinal() + 6)
    completed_this_week = [
        item.title for item in missions
        if item.completed_at and week_start <= item.completed_at.date() <= week_end
    ]
    return {
        "profile": format_profile(profile) if profile else {},
        "missions_total": len(missions),
        "missions_completed": mission_done,
        "missions_completed_this_week": completed_this_week,
        "missions_pending": [item.title for item in missions if not item.completed],
        "projects": [project_payload(item, db) for item in projects],
    }


@app.get("/overview")
def get_overview(db: Session = Depends(get_db)):
    context = get_growth_context(db)
    total_milestones = sum(item["total_milestones"] for item in context["projects"])
    done_milestones = sum(item["completed_milestones"] for item in context["projects"])
    return {
        "missions_total": context["missions_total"],
        "missions_completed": context["missions_completed"],
        "mission_progress": round(context["missions_completed"] / context["missions_total"] * 100) if context["missions_total"] else 0,
        "projects_total": len(context["projects"]),
        "active_projects": sum(1 for item in context["projects"] if item["status"] == "active"),
        "projects_completed": sum(1 for item in context["projects"] if item["status"] == "completed"),
        "milestones_total": total_milestones,
        "milestones_completed": done_milestones,
        "recent_projects": context["projects"][:3],
        "recent_reviews": [
            {"id": item.id, "week_start": item.week_start, "week_end": item.week_end, "created_at": item.created_at.isoformat()}
            for item in db.query(WeeklyReview).order_by(WeeklyReview.id.desc()).limit(3).all()
        ],
    }


def call_gemini(prompt, system_instruction):
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise HTTPException(status_code=503, detail="Gemini API key is missing. Check backend/.env and restart the backend.")
    client = genai.Client(api_key=api_key)
    errors = []
    for model in ["gemini-4-hydrogen", "gemini-3.8-flash", "gemini-3.5-flash-lite"]:
        try:
            return generate_with_retry(client, model, prompt, system_instruction, attempts=2)
        except Exception as exc:
            errors.append(f"{model}: {str(exc)[:180]}")
    raise HTTPException(status_code=503, detail="AI generation failed. Try again shortly. " + " | ".join(errors))


@app.post("/reviews/generate")
def generate_weekly_review(db: Session = Depends(get_db)):
    context = get_growth_context(db)
    today = date.today()
    week_start = date.fromordinal(today.toordinal() - today.weekday()).isoformat()
    week_end = date.fromordinal(today.toordinal() + (6 - today.weekday())).isoformat()
    system = "You are a direct, evidence-based career coach. Use only the supplied progress data. Never invent completed work or claim activity not recorded. Return a clear weekly review with sections: Wins, Gaps, Next Week, and Honest Assessment. Keep it concise and actionable."
    prompt = "Create this student's weekly career progress review for " + week_start + " to " + week_end + ".\n\nProgress data:\n" + json.dumps(context, ensure_ascii=False, indent=2)
    content = call_gemini(prompt, system)
    review = WeeklyReview(week_start=week_start, week_end=week_end, content=content)
    db.add(review)
    db.commit()
    db.refresh(review)
    return {"id": review.id, "week_start": review.week_start, "week_end": review.week_end, "content": review.content, "created_at": review.created_at.isoformat()}


@app.get("/reviews")
def get_weekly_reviews(db: Session = Depends(get_db)):
    reviews = db.query(WeeklyReview).order_by(WeeklyReview.id.desc()).all()
    return {"reviews": [{"id": item.id, "week_start": item.week_start, "week_end": item.week_end, "content": item.content, "created_at": item.created_at.isoformat()} for item in reviews]}


@app.post("/planning/adapt")
def adapt_learning_plan(db: Session = Depends(get_db)):
    context = get_growth_context(db)
    system = "You are Career OS's adaptive learning planner. Analyze actual completed and pending missions, skills, and project milestones. Recommend a realistic next 7-day plan. Do not mark tasks complete, alter records, or repeat completed tasks unless revision is justified. Clearly label priorities and explain any schedule adjustment. Keep it concise and specific."
    prompt = "Adapt the student's upcoming learning plan using only this current progress data:\n" + json.dumps(context, ensure_ascii=False, indent=2)
    return {"plan": call_gemini(prompt, system), "based_on": {"missions_completed": context["missions_completed"], "missions_total": context["missions_total"], "projects": len(context["projects"])}}


# Career Launch Suite

def internship_payload(item):
    return {"id": item.id, "company": item.company, "role": item.role, "location": item.location or "", "url": item.url or "", "applied_on": item.applied_on or "", "follow_up": item.follow_up or "", "status": item.status, "notes": item.notes or "", "created_at": item.created_at.isoformat()}


@app.get("/resume")
def get_resume(db: Session = Depends(get_db)):
    item = db.query(Resume).first()
    if not item:
        item = Resume()
        db.add(item)
        db.commit()
        db.refresh(item)
    return {"headline": item.headline or "", "summary": item.summary or "", "education": item.education or "", "experience": item.experience or "", "projects": item.projects or "", "skills": item.skills or "", "links": item.links or ""}


@app.put("/resume")
def save_resume(data: ResumeData, db: Session = Depends(get_db)):
    item = db.query(Resume).first()
    if not item:
        item = Resume()
        db.add(item)
    for key, value in data.model_dump().items():
        setattr(item, key, value.strip())
    db.commit()
    return {"message": "Resume saved.", "resume": get_resume(db)}


@app.get("/internships")
def get_internships(db: Session = Depends(get_db)):
    items = db.query(Internship).order_by(Internship.created_at.desc()).all()
    return {"internships": [internship_payload(item) for item in items]}


@app.post("/internships")
def create_internship(data: InternshipCreate, db: Session = Depends(get_db)):
    if data.status not in ["saved", "applied", "assessment", "interview", "offer", "rejected"]:
        raise HTTPException(status_code=400, detail="Invalid application status.")
    item = Internship(**data.model_dump())
    item.company = item.company.strip()
    item.role = item.role.strip()
    db.add(item)
    db.commit()
    db.refresh(item)
    return internship_payload(item)


@app.patch("/internships/{item_id}")
def update_internship(item_id: int, data: InternshipUpdate, db: Session = Depends(get_db)):
    item = db.query(Internship).filter(Internship.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Application not found.")
    updates = data.model_dump(exclude_unset=True)
    if "status" in updates and updates["status"] not in ["saved", "applied", "assessment", "interview", "offer", "rejected"]:
        raise HTTPException(status_code=400, detail="Invalid application status.")
    for key, value in updates.items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)
    return internship_payload(item)


@app.delete("/internships/{item_id}")
def delete_internship(item_id: int, db: Session = Depends(get_db)):
    item = db.query(Internship).filter(Internship.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Application not found.")
    db.delete(item)
    db.commit()
    return {"message": "Application deleted."}


def github_api(path):
    request = Request("https://api.github.com" + path, headers={"Accept": "application/vnd.github+json", "User-Agent": "CareerOS"})
    try:
        with urlopen(request, timeout=12) as response:
            return json.loads(response.read().decode("utf-8"))
    except HTTPError as exc:
        if exc.code == 404:
            raise HTTPException(status_code=404, detail="GitHub repository not found or not public.")
        if exc.code == 403:
            raise HTTPException(status_code=429, detail="GitHub API rate limit reached. Try again later.")
        raise HTTPException(status_code=502, detail="GitHub could not complete the request.")
    except (URLError, TimeoutError):
        raise HTTPException(status_code=502, detail="Could not reach GitHub. Check your connection and try again.")


@app.post("/github/analyze")
def analyze_github(data: dict):
    raw_url = str(data.get("url", "")).strip()
    parsed = urlparse(raw_url)
    if parsed.netloc.lower() not in ["github.com", "www.github.com"]:
        raise HTTPException(status_code=400, detail="Enter a public github.com repository URL.")
    parts = [part for part in parsed.path.strip("/").split("/") if part]
    if len(parts) < 2:
        raise HTTPException(status_code=400, detail="Use a repository URL such as https://github.com/owner/repository.")
    owner, repo = parts[0], parts[1].removesuffix(".git")
    encoded = f"/{owner}/{repo}"
    info = github_api("/repos" + encoded)
    languages = github_api("/repos" + encoded + "/languages")
    commits = github_api("/repos" + encoded + "/commits?per_page=5")
    contents = github_api("/repos" + encoded + "/contents")
    report = {
        "name": info.get("full_name"), "description": info.get("description") or "No repository description.",
        "url": info.get("html_url"), "stars": info.get("stargazers_count", 0), "forks": info.get("forks_count", 0),
        "default_branch": info.get("default_branch", "main"), "updated_at": info.get("updated_at"),
        "languages": languages, "root_files": [item.get("name") for item in contents[:30]],
        "recent_commits": [{"message": (item.get("commit", {}).get("message", "").splitlines() or [""])[0], "date": item.get("commit", {}).get("author", {}).get("date", "")} for item in commits],
        "note": "This report uses public GitHub API metadata. It does not execute code, audit security, or prove code quality."
    }
    db = SessionLocal()
    try:
        db.add(GitHubScan(repo_url=raw_url, full_name=report["name"], report=json.dumps(report, ensure_ascii=False)))
        db.commit()
    finally:
        db.close()
    return report


@app.get("/readiness")
def career_readiness(db: Session = Depends(get_db)):
    profile = db.query(Profile).first()
    missions = db.query(Mission).all()
    projects = db.query(Project).all()
    resume = db.query(Resume).first()
    applications = db.query(Internship).all()
    skills = len(json.loads(profile.skills or "[]")) if profile else 0
    completed = sum(1 for item in missions if item.completed)
    project_count = sum(1 for item in projects if item.status == "completed")
    has_resume = bool(resume and any([resume.summary, resume.education, resume.projects, resume.skills]))
    parts = {
        "career_profile": 15 if profile and profile.name and profile.target_role and profile.cgpa else 0,
        "skills_documented": min(15, skills * 3),
        "learning_execution": round(min(20, completed / max(len(missions), 1) * 20)),
        "project_evidence": min(25, len(projects) * 5 + project_count * 5),
        "resume": 15 if has_resume else 0,
        "application_activity": min(10, len(applications) * 2),
    }
    total = sum(parts.values())
    return {"score": total, "level": "Strong evidence" if total >= 75 else "Building momentum" if total >= 45 else "Early stage", "components": parts, "completed_missions": completed, "total_missions": len(missions), "projects": len(projects), "completed_projects": project_count, "applications": len(applications), "disclaimer": "A progress indicator based on data entered in Career OS, not a hiring prediction or guarantee."}
