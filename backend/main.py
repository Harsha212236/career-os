import json
import os
import time
from datetime import datetime
from pathlib import Path
from typing import List

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from google.genai import types
from pydantic import BaseModel, Field
from sqlalchemy import Column, DateTime, Integer, String, Text, create_engine
from sqlalchemy.orm import Session, declarative_base, sessionmaker

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

app = FastAPI(title="Career OS API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DATABASE_URL = f"sqlite:///{BASE_DIR / 'career_os.db'}"
engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base = declarative_base()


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


Base.metadata.create_all(bind=engine)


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
