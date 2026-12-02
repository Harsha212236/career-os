from fastapi import FastAPI, Depends
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import create_engine, Column, Integer, String, Text
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from pydantic import BaseModel, Field
from typing import List
import json

app = FastAPI(title="Career OS API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

DATABASE_URL = "sqlite:///./career_os.db"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False}
)

SessionLocal = sessionmaker(bind=engine)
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


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def format_profile(profile):
    return {
        "name": profile.name,
        "college": profile.college,
        "degree": profile.degree,
        "branch": profile.branch,
        "year": profile.year,
        "cgpa": profile.cgpa,
        "target_role": profile.target_role,
        "interests": profile.interests,
        "skills": json.loads(profile.skills)
    }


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
        "profile": format_profile(profile)
    }