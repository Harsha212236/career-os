import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  UserRound,
  Code,
  FolderKanban,
  Target,
  GitBranch,
  Settings,
  Bell,
  Plus,
  X,
  Save,
  GraduationCap,
  BriefcaseBusiness,
  Brain
} from "lucide-react";

import "./App.css";

const API = "http://127.0.0.1:8000";

type Profile = {
  name: string;
  college: string;
  degree: string;
  branch: string;
  year: string;
  cgpa: string;
  target_role: string;
  interests: string;
  skills: string[];
};

const emptyProfile: Profile = {
  name: "",
  college: "",
  degree: "",
  branch: "",
  year: "",
  cgpa: "",
  target_role: "",
  interests: "",
  skills: []
};

function App() {
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [skillInput, setSkillInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadProfile() {
      try {
        const response = await fetch(`${API}/profile`);

        if (!response.ok) {
          throw new Error("Could not load profile");
        }

        const data = await response.json();
        setProfile(data);
      } catch {
        setError("Backend unavailable. Make sure the Python server is running.");
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, []);

  function updateField(field: keyof Profile, value: string) {
    setProfile(prev => ({
      ...prev,
      [field]: value
    }));
  }

  function addSkill() {
    const skill = skillInput.trim();

    if (!skill) return;

    if (profile.skills.some(s => s.toLowerCase() === skill.toLowerCase())) {
      setSkillInput("");
      return;
    }

    setProfile(prev => ({
      ...prev,
      skills: [...prev.skills, skill]
    }));

    setSkillInput("");
  }

  function removeSkill(skill: string) {
    setProfile(prev => ({
      ...prev,
      skills: prev.skills.filter(s => s !== skill)
    }));
  }

  async function saveProfile() {
    setSaving(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch(`${API}/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(profile)
      });

      if (!response.ok) {
        throw new Error("Save failed");
      }

      const data = await response.json();
      setProfile(data.profile);
      setMessage("Profile saved successfully!");
    } catch {
      setError("Could not save profile. Check your backend connection.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="loading">Loading Career OS...</div>;
  }

  return (
    <div className="app">

      <aside className="sidebar">
        <div className="logo">
          <div className="logo-icon">C</div>
          <span>CAREER OS</span>
        </div>

        <p className="menu-label">WORKSPACE</p>

        <nav>
          <button className="nav-item">
            <LayoutDashboard size={19} /> Overview
          </button>

          <button className="nav-item active">
            <UserRound size={19} /> My Profile
          </button>

          <button className="nav-item">
            <Code size={19} /> My Skills
          </button>

          <button className="nav-item">
            <FolderKanban size={19} /> Projects
          </button>

          <button className="nav-item">
            <Target size={19} /> Daily Missions
          </button>

          <button className="nav-item">
            <GitBranch size={19} /> GitBranch
          </button>
        </nav>

        <div className="sidebar-bottom">
          <button className="nav-item">
            <Settings size={19} /> Settings
          </button>

          <div className="profile-mini">
            <div className="avatar">
              {profile.name ? profile.name[0].toUpperCase() : "H"}
            </div>

            <div>
              <strong>{profile.name || "Your Profile"}</strong>
              <small>Career Workspace</small>
            </div>
          </div>
        </div>
      </aside>

      <main className="main">

        <header className="topbar">
          <div>
            <span className="breadcrumb">Workspace / </span>
            <strong>My Profile</strong>
          </div>

          <Bell size={19} />
        </header>

        <section className="content">

          <div className="welcome">
            <div>
              <p className="eyebrow">YOUR CAREER STARTS HERE</p>
              <h1>Build your profile.</h1>
              <p className="subtitle">
                Give Career OS the context it needs to guide your growth.
              </p>
            </div>
          </div>

          {error && <div className="error-message">{error}</div>}
          {message && <div className="success-message">{message}</div>}

          <div className="profile-layout">

            <div className="form-column">

              <div className="panel">
                <div className="panel-heading">
                  <div className="heading-icon">
                    <UserRound size={20} />
                  </div>

                  <div>
                    <h2>Personal information</h2>
                    <p>Tell us a little about yourself.</p>
                  </div>
                </div>

                <div className="form-grid">

                  <div className="field full">
                    <label>Full name</label>
                    <input
                      value={profile.name}
                      onChange={e => updateField("name", e.target.value)}
                      placeholder="Enter your name"
                    />
                  </div>

                  <div className="field full">
                    <label>College / University</label>
                    <input
                      value={profile.college}
                      onChange={e => updateField("college", e.target.value)}
                      placeholder="Your institution"
                    />
                  </div>

                  <div className="field">
                    <label>Degree</label>
                    <input
                      value={profile.degree}
                      onChange={e => updateField("degree", e.target.value)}
                      placeholder="B.Tech"
                    />
                  </div>

                  <div className="field">
                    <label>Branch / Specialisation</label>
                    <input
                      value={profile.branch}
                      onChange={e => updateField("branch", e.target.value)}
                      placeholder="Computer Science"
                    />
                  </div>

                  <div className="field">
                    <label>Current year</label>
                    <input
                      value={profile.year}
                      onChange={e => updateField("year", e.target.value)}
                      placeholder="2nd Year"
                    />
                  </div>

                  <div className="field">
                    <label>Current CGPA</label>
                    <input
                      value={profile.cgpa}
                      onChange={e => updateField("cgpa", e.target.value)}
                      placeholder="8.72"
                    />
                  </div>

                </div>
              </div>

              <div className="panel">
                <div className="panel-heading">
                  <div className="heading-icon">
                    <BriefcaseBusiness size={20} />
                  </div>

                  <div>
                    <h2>Career direction</h2>
                    <p>Where do you want your career to go?</p>
                  </div>
                </div>

                <div className="field">
                  <label>Target job role</label>
                  <input
                    value={profile.target_role}
                    onChange={e => updateField("target_role", e.target.value)}
                    placeholder="e.g. AI Engineer, Software Developer"
                  />
                </div>

                <div className="field">
                  <label>Areas of interest</label>
                  <textarea
                    value={profile.interests}
                    onChange={e => updateField("interests", e.target.value)}
                    placeholder="What technologies or fields interest you?"
                    rows={4}
                  />
                </div>
              </div>

              <div className="panel">
                <div className="panel-heading">
                  <div className="heading-icon">
                    <Code size={20} />
                  </div>

                  <div>
                    <h2>Your skills</h2>
                    <p>Add the technologies and skills you know.</p>
                  </div>
                </div>

                <div className="skill-input">
                  <input
                    value={skillInput}
                    onChange={e => setSkillInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addSkill();
                      }
                    }}
                    placeholder="Enter a skill, e.g. Python"
                  />

                  <button onClick={addSkill}>
                    <Plus size={18} /> Add
                  </button>
                </div>

                <div className="skills-list">
                  {profile.skills.map(skill => (
                    <div className="skill-tag" key={skill}>
                      {skill}
                      <button onClick={() => removeSkill(skill)}>
                        <X size={14} />
                      </button>
                    </div>
                  ))}

                  {profile.skills.length === 0 && (
                    <p className="empty-skills">
                      Your added skills will appear here.
                    </p>
                  )}
                </div>
              </div>

              <button
                className="save-button"
                onClick={saveProfile}
                disabled={saving}
              >
                <Save size={18} />
                {saving ? "Saving..." : "Save Career Profile"}
              </button>

            </div>

            <div className="side-column">

              <div className="panel summary-panel">
                <div className="heading-icon">
                  <GraduationCap size={22} />
                </div>

                <p className="eyebrow">PROFILE OVERVIEW</p>

                <h2>{profile.name || "Your Name"}</h2>

                <p className="summary-college">
                  {profile.college || "Your college will appear here"}
                </p>

                <div className="summary-divider" />

                <div className="summary-item">
                  <span>Education</span>
                  <strong>{profile.degree || "Not added"}</strong>
                </div>

                <div className="summary-item">
                  <span>Year</span>
                  <strong>{profile.year || "Not added"}</strong>
                </div>

                <div className="summary-item">
                  <span>CGPA</span>
                  <strong>{profile.cgpa || "Not added"}</strong>
                </div>

                <div className="summary-item">
                  <span>Skills added</span>
                  <strong>{profile.skills.length}</strong>
                </div>
              </div>

              <div className="panel mentor-card">
                <Brain size={26} />

                <h2>Your AI mentor needs context.</h2>

                <p>
                  Your profile will help Career OS understand your background
                  and eventually generate personalised career recommendations.
                </p>

                <span>PROFILE SETUP</span>
              </div>

            </div>

          </div>

          <footer>
            CAREER OS <span>•</span> Build skills. Build projects. Build your future.
          </footer>

        </section>
      </main>
    </div>
  );
}

export default App;