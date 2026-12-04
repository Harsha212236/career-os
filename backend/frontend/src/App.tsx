import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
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
  Brain,
  Send,
  Trash2,
  Sparkles,
  Bot,
  MessageCircle,
  LoaderCircle,
  CheckCircle2,
  Circle,
  CalendarDays,
  Trophy,
  CalendarCheck,
  RefreshCw,
  FolderPlus,
  FileText,
  Briefcase,
  Activity,
  ExternalLink,
  Search,
  Download,
} from "lucide-react";
import "./App.css";

const API = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";

// ---- Authentication ----
let onUnauthenticated: () => void = () => {};

async function apiRequest(input: RequestInfo | URL, init?: RequestInit) {
  const token = localStorage.getItem("token") || "";
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string> || {}),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const response = await fetch(input, { ...init, headers });
  if (response.status === 401) {
    onUnauthenticated();
  }
  return response;
}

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

type Mission = {
  id: number;
  week: number;
  day: number;
  title: string;
  description: string;
  deliverable: string;
  completed: boolean;
};

type ChatMessage = {
  id?: number;
  role: "user" | "assistant";
  content: string;
  created_at?: string;
};

type Project = {
  id: number;
  title: string;
  description: string;
  status: "planning" | "active" | "completed" | "on_hold";
  target_date: string;
  milestones: { id: number; title: string; completed: boolean }[];
  completed_milestones: number;
  total_milestones: number;
  progress: number;
};

type Overview = {
  missions_total: number;
  missions_completed: number;
  mission_progress: number;
  projects_total: number;
  active_projects: number;
  projects_completed: number;
  milestones_total: number;
  milestones_completed: number;
  recent_projects: Project[];
  recent_reviews: { id: number; week_start: string; week_end: string; created_at: string }[];
};

type WeeklyReview = { id: number; week_start: string; week_end: string; content: string; created_at: string };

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

function ArrowRightIcon() { return <span className="arrow-right">â†’</span>; }

function App() {
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [skillInput, setSkillInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [page, setPage] = useState<"overview" | "profile" | "mentor" | "missions" | "projects" | "review" | "github" | "resume" | "internships" | "readiness">("overview");
  const [missions, setMissions] = useState<Mission[]>([]);
  const [missionLoading, setMissionLoading] = useState(false);
  const [missionError, setMissionError] = useState("");
  const [selectedWeek, setSelectedWeek] = useState(1);
  const [projects, setProjects] = useState<Project[]>([]);
  const [overview, setOverview] = useState<Overview | null>(null);
  const [projectTitle, setProjectTitle] = useState("");
  const [projectDescription, setProjectDescription] = useState("");
  const [projectDate, setProjectDate] = useState("");
  const [projectSaving, setProjectSaving] = useState(false);
  const [projectError, setProjectError] = useState("");
  const [milestoneInputs, setMilestoneInputs] = useState<Record<number, string>>({});
  const [reviews, setReviews] = useState<WeeklyReview[]>([]);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [adaptivePlan, setAdaptivePlan] = useState("");
  const [adaptLoading, setAdaptLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [githubReport, setGithubReport] = useState<any>(null);
  const [githubLoading, setGithubLoading] = useState(false);
  const [githubError, setGithubError] = useState("");
  const [resume, setResume] = useState({ headline: "", summary: "", education: "", experience: "", projects: "", skills: "", links: "" });
  const [resumeMessage, setResumeMessage] = useState("");
  const [internships, setInternships] = useState<any[]>([]);
  const [internshipForm, setInternshipForm] = useState({ company: "", role: "", location: "", url: "", applied_on: "", follow_up: "", status: "saved", notes: "" });
  const [readiness, setReadiness] = useState<any>(null);
  const [launchError, setLaunchError] = useState("");
  const [authenticated, setAuthenticated] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function loadData() {
      try {
        const [profileResponse, historyResponse, missionResponse] = await Promise.all([
          apiRequest(`${API}/profile`),
          apiRequest(`${API}/chat/history`),
          apiRequest(`${API}/missions`)
        ]);

        if (!profileResponse.ok) throw new Error("Could not load profile.");
        const profileData = await profileResponse.json();
        setProfile(profileData);

        if (missionResponse.ok) {
          const missionData = await missionResponse.json();
          setMissions(missionData.missions || []);
        }

        if (historyResponse.ok) {
          const historyData = await historyResponse.json();
          setChatMessages(historyData.messages || []);
        }
        const [projectResponse, overviewResponse, reviewResponse] = await Promise.all([
          apiRequest(`${API}/projects`), apiRequest(`${API}/overview`), apiRequest(`${API}/reviews`)
        ]);
        if (projectResponse.ok) setProjects((await projectResponse.json()).projects || []);
        if (overviewResponse.ok) setOverview(await overviewResponse.json());
        if (reviewResponse.ok) setReviews((await reviewResponse.json()).reviews || []);
        const [resumeResponse, internshipResponse, readinessResponse] = await Promise.all([apiRequest(`${API}/resume`), apiRequest(`${API}/internships`), apiRequest(`${API}/readiness`)]);
        if (resumeResponse.ok) setResume(await resumeResponse.json());
        if (internshipResponse.ok) setInternships((await internshipResponse.json()).internships || []);
        if (readinessResponse.ok) setReadiness(await readinessResponse.json());
      } catch {
        setError("Backend unavailable. Make sure the Python server is running.");
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  useEffect(() => {
    let mounted = true;
    async function initAuth() {
      onUnauthenticated = () => {
        if (!mounted) return;
        setAuthenticated(false);
        localStorage.removeItem("token");
        setLoginError("Session expired. Please sign in again.");
      };
      const token = localStorage.getItem("token");
      if (!token) {
        setAuthenticated(false);
        return;
      }
      try {
        const response = await apiRequest(`${API}/auth/me`);
        if (mounted) setAuthenticated(response.ok);
        if (mounted && !response.ok) localStorage.removeItem("token");
      } catch {
        if (mounted) {
          setAuthenticated(false);
          localStorage.removeItem("token");
        }
      }
    }
    initAuth();
    return () => {
      mounted = false;
    };
  }, []);


  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages, chatLoading, page]);

  function updateField(field: keyof Profile, value: string) {
    setProfile(prev => ({ ...prev, [field]: value }));
  }

  function addSkill() {
    const skill = skillInput.trim();
    if (!skill) return;

    if (profile.skills.some(s => s.toLowerCase() === skill.toLowerCase())) {
      setSkillInput("");
      return;
    }

    setProfile(prev => ({ ...prev, skills: [...prev.skills, skill] }));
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
      const response = await apiRequest(`${API}/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(profile)
      });

      if (!response.ok) throw new Error("Save failed.");
      const data = await response.json();
      setProfile(data.profile);
      setMessage("Profile saved successfully!");
    } catch {
      setError("Could not save profile. Check your backend connection.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleMission(mission: Mission) {
    setMissionLoading(true);
    setMissionError("");
    try {
      const response = await apiRequest(`${API}/missions/${mission.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: !mission.completed })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not update mission.");
      setMissions(prev => prev.map(item =>
        item.id === mission.id ? { ...item, completed: data.completed } : item
      ));
      const overviewResponse = await apiRequest(`${API}/overview`);
      if (overviewResponse.ok) setOverview(await overviewResponse.json());
    } catch (err) {
      setMissionError(err instanceof Error ? err.message : "Could not update mission.");
    } finally {
      setMissionLoading(false);
    }
  }

  async function sendMessage(event?: FormEvent) {
    event?.preventDefault();
    const text = chatInput.trim();
    if (!text || chatLoading) return;

    setChatInput("");
    setChatError("");
    setChatMessages(prev => [...prev, { role: "user", content: text }]);
    setChatLoading(true);

    try {
      const response = await apiRequest(`${API}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text })
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "The mentor could not respond.");
      }

      setChatMessages(prev => [...prev, data.message]);
    } catch (err) {
      const errorText = err instanceof Error ? err.message : "Something went wrong.";
      setChatError(errorText);
      setChatMessages(prev => prev.filter((item, index) =>
        !(index === prev.length - 1 && item.role === "user" && item.content === text)
      ));
      setChatInput(text);
    } finally {
      setChatLoading(false);
    }
  }

  async function clearHistory() {
    if (!window.confirm("Clear all saved mentor conversations?")) return;

    try {
      const response = await apiRequest(`${API}/chat/history`, { method: "DELETE" });
      if (!response.ok) throw new Error("Could not clear chat history.");
      setChatMessages([]);
      setChatError("");
    } catch {
      setChatError("Could not clear chat history. Check the backend.");
    }
  }

  async function refreshGrowthData() {
    const [projectResponse, overviewResponse, reviewResponse] = await Promise.all([
      apiRequest(`${API}/projects`), apiRequest(`${API}/overview`), apiRequest(`${API}/reviews`)
    ]);
    if (projectResponse.ok) setProjects((await projectResponse.json()).projects || []);
    if (overviewResponse.ok) setOverview(await overviewResponse.json());
    if (reviewResponse.ok) setReviews((await reviewResponse.json()).reviews || []);
  }

  async function createProject(event: FormEvent) {
    event.preventDefault();
    if (!projectTitle.trim()) return;
    setProjectSaving(true);
    setProjectError("");
    try {
      const response = await apiRequest(`${API}/projects`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: projectTitle, description: projectDescription, target_date: projectDate })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not create project.");
      setProjectTitle(""); setProjectDescription(""); setProjectDate("");
      await refreshGrowthData();
    } catch (err) {
      setProjectError(err instanceof Error ? err.message : "Could not create project.");
    } finally { setProjectSaving(false); }
  }

  async function changeProjectStatus(project: Project, status: Project["status"]) {
    const response = await apiRequest(`${API}/projects/${project.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status })
    });
    if (response.ok) await refreshGrowthData();
  }

  async function deleteProject(project: Project) {
    if (!window.confirm(`Delete ${project.title} and its milestones?`)) return;
    const response = await apiRequest(`${API}/projects/${project.id}`, { method: "DELETE" });
    if (response.ok) await refreshGrowthData();
  }

  async function addMilestone(project: Project) {
    const title = (milestoneInputs[project.id] || "").trim();
    if (!title) return;
    const response = await apiRequest(`${API}/projects/${project.id}/milestones`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title })
    });
    if (response.ok) {
      setMilestoneInputs(prev => ({ ...prev, [project.id]: "" }));
      await refreshGrowthData();
    }
  }

  async function toggleMilestone(project: Project, milestone: Project["milestones"][number]) {
    const response = await apiRequest(`${API}/projects/${project.id}/milestones/${milestone.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ completed: !milestone.completed })
    });
    if (response.ok) await refreshGrowthData();
  }

  async function generateReview() {
    setReviewLoading(true); setReviewError("");
    try {
      const response = await apiRequest(`${API}/reviews/generate`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not generate review.");
      setReviews(prev => [data, ...prev]);
      await refreshGrowthData();
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : "Could not generate review.");
    } finally { setReviewLoading(false); }
  }

  async function adaptPlan() {
    setAdaptLoading(true); setReviewError(""); setAdaptivePlan("");
    try {
      const response = await apiRequest(`${API}/planning/adapt`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Could not adapt the plan.");
      setAdaptivePlan(data.plan || "No plan returned.");
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : "Could not adapt the plan.");
    } finally { setAdaptLoading(false); }
  }

  async function analyzeGithub(event: FormEvent) {
    event.preventDefault(); setGithubLoading(true); setGithubError(""); setGithubReport(null);
    try { const response = await apiRequest(`${API}/github/analyze`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: githubUrl }) }); const data = await response.json(); if (!response.ok) throw new Error(data.detail || "Analysis failed."); setGithubReport(data); }
    catch (err) { setGithubError(err instanceof Error ? err.message : "Could not analyze repository."); }
    finally { setGithubLoading(false); }
  }

  async function saveResume(event?: FormEvent) {
    event?.preventDefault(); setResumeMessage(""); setLaunchError("");
    try { const response = await apiRequest(`${API}/resume`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(resume) }); const data = await response.json(); if (!response.ok) throw new Error(data.detail || "Could not save resume."); setResume(data.resume); setResumeMessage("Resume saved."); }
    catch (err) { setLaunchError(err instanceof Error ? err.message : "Could not save resume."); }
  }

  async function addInternship(event: FormEvent) {
    event.preventDefault(); setLaunchError("");
    try { const response = await apiRequest(`${API}/internships`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(internshipForm) }); const data = await response.json(); if (!response.ok) throw new Error(data.detail || "Could not save application."); setInternships(prev => [data, ...prev]); setInternshipForm({ company: "", role: "", location: "", url: "", applied_on: "", follow_up: "", status: "saved", notes: "" }); const rr = await apiRequest(`${API}/readiness`); if (rr.ok) setReadiness(await rr.json()); }
    catch (err) { setLaunchError(err instanceof Error ? err.message : "Could not save application."); }
  }

  async function changeInternship(item: any, updates: any) {
    const response = await apiRequest(`${API}/internships/${item.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(updates) });
    if (response.ok) setInternships(prev => prev.map(row => row.id === item.id ? { ...row, ...updates } : row));
  }

  async function removeInternship(item: any) {
    if (!window.confirm(`Delete ${item.company} application?`)) return;
    const response = await apiRequest(`${API}/internships/${item.id}`, { method: "DELETE" });
    if (response.ok) { setInternships(prev => prev.filter(row => row.id !== item.id)); const rr = await apiRequest(`${API}/readiness`); if (rr.ok) setReadiness(await rr.json()); }
  }

  function printResume() {
    const safe = (value: string) => value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] || char));
    const sections = [["PROFILE", resume.summary], ["EDUCATION", resume.education], ["EXPERIENCE", resume.experience], ["PROJECTS", resume.projects], ["SKILLS", resume.skills], ["LINKS", resume.links]].filter(row => row[1].trim());
    const win = window.open("", "_blank"); if (!win) { setLaunchError("Allow pop-ups to export your resume."); return; }
    win.document.write(`<html><head><title>Resume</title><style>body{font-family:Arial,sans-serif;color:#222;max-width:800px;margin:40px auto;line-height:1.5}h1{margin-bottom:4px}h2{font-size:14px;border-bottom:1px solid #bbb;padding-bottom:5px;margin-top:24px}p{white-space:pre-wrap;margin:8px 0}@media print{body{margin:18mm}}</style></head><body><h1>${safe(profile.name || "Your Name")}</h1><strong>${safe(resume.headline)}</strong><p>${safe(profile.college)} Â· ${""}</p>${sections.map(row => `<h2>${row[0]}</h2><p>${safe(row[1])}</p>`).join("")}<script>window.onload=()=>window.print()<\/script></body></html>`); win.document.close();
  }

  async function refreshReadiness() { const response = await apiRequest(`${API}/readiness`); if (response.ok) setReadiness(await response.json()); }

  async function login(event: FormEvent) {
    event.preventDefault();
    setLoginError("");
    setLoggingIn(true);
    try {
      const response = await apiRequest(`${API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || "Login failed.");
      localStorage.setItem("token", data.access_token);
      setAuthenticated(true);
      setLoginError("");
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoggingIn(false);
    }
  }

  function logout() {
    localStorage.removeItem("token");
    setAuthenticated(false);
    setUsername("");
    setPassword("");
    setLoginError("");
  }

  if (loading) {
    return <div className="loading">Loading Career OS...</div>;
  }

  if (!authenticated) {
    return (
      <div className="app login-page">
        <div className="login-panel">
          <div className="logo">
            <div className="logo-icon">C</div>
            <span>CAREER OS</span>
          </div>
          <h2>Sign in to Career OS</h2>
          {loginError && <div className="error-message">{loginError}</div>}
          <form className="login-form" onSubmit={login}>
            <div className="field">
              <label>Username</label>
              <input
                value={username}
                onChange={e => setUsername(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label>Password</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />
            </div>
            <button className="save-button" disabled={loggingIn}>
              {loggingIn ? "Signing in..." : "Sign in"}
            </button>
          </form>
          <p className="muted-copy">
            Access is restricted to the configured admin account.
          </p>
        </div>
      </div>
    );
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
          <button className={`nav-item ${page === "overview" ? "active" : ""}`} onClick={() => setPage("overview")}>
            <LayoutDashboard size={19} /> Overview
          </button>
          <button
            className={`nav-item ${page === "profile" ? "active" : ""}`}
            onClick={() => setPage("profile")}
          >
            <UserRound size={19} /> My Profile
          </button>
          <button
            className={`nav-item ${page === "profile" ? "active" : ""}`}
            onClick={() => setPage("profile")}
          >
            <Code size={19} /> My Skills
          </button>
          <button className={`nav-item ${page === "projects" ? "active" : ""}`} onClick={() => setPage("projects")}>
            <FolderKanban size={19} /> Projects
          </button>
          <button
            className={`nav-item ${page === "missions" ? "active" : ""}`}
            onClick={() => setPage("missions")}
          >
            <Target size={19} /> Daily Missions
          </button>
          <button className={`nav-item ${page === "review" ? "active" : ""}`} onClick={() => setPage("review")}>
            <CalendarCheck size={19} /> Weekly Review
          </button>
          <button className={`nav-item ${page === "github" ? "active" : ""}`} onClick={() => setPage("github")}><GitBranch size={19} /> GitHub Analyzer</button>
          <button className={`nav-item ${page === "resume" ? "active" : ""}`} onClick={() => setPage("resume")}><FileText size={19} /> Resume Builder</button>
          <button className={`nav-item ${page === "internships" ? "active" : ""}`} onClick={() => setPage("internships")}><Briefcase size={19} /> Internships</button>
          <button className={`nav-item ${page === "readiness" ? "active" : ""}`} onClick={() => setPage("readiness")}><Activity size={19} /> Readiness</button>
          <button
            className={`nav-item ${page === "mentor" ? "active" : ""}`}
            onClick={() => setPage("mentor")}
          >
            <Brain size={19} /> AI Mentor
          </button>
        </nav>

        <div className="sidebar-bottom">
          <button className="nav-item">
            <Settings size={19} /> Settings
          </button>
          <button className="nav-item" onClick={logout} title="Sign out">
            Sign out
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
            <strong>{{ overview: "Overview", profile: "My Profile", missions: "Daily Missions", projects: "Project Tracker", review: "Weekly Review", mentor: "AI Career Mentor", github: "GitHub Analyzer", resume: "Resume Builder", internships: "Internship Tracker", readiness: "Career Readiness" }[page]}</strong>
          </div>
          <Bell size={19} />
        </header>

        {page === "overview" ? (
          <section className="growth-content">
            <div className="growth-heading">
              <div><p className="eyebrow">YOUR CAREER COMMAND CENTER</p><h1>Good progress starts with visibility.</h1><p className="subtitle">A live snapshot of your learning and project work.</p></div>
              <button className="primary-action" onClick={() => setPage("review")}><CalendarCheck size={16} /> Weekly review</button>
            </div>
            <div className="stat-grid">
              <div className="stat-card"><span>MISSIONS COMPLETED</span><strong>{overview?.missions_completed || 0}<small> / {overview?.missions_total || 0}</small></strong><div className="mini-track"><i style={{ width: `${overview?.mission_progress || 0}%` }} /></div></div>
              <div className="stat-card"><span>ACTIVE PROJECTS</span><strong>{overview?.active_projects || 0}</strong><small>{overview?.projects_total || 0} total projects</small></div>
              <div className="stat-card"><span>MILESTONES DONE</span><strong>{overview?.milestones_completed || 0}<small> / {overview?.milestones_total || 0}</small></strong><small>Across all projects</small></div>
              <div className="stat-card"><span>PROJECTS COMPLETED</span><strong>{overview?.projects_completed || 0}</strong><small>Move ideas into finished work</small></div>
            </div>
            <div className="growth-columns">
              <div className="growth-panel"><div className="section-title"><div><h2>Current projects</h2><p>Pick up where you left off.</p></div><button onClick={() => setPage("projects")}>View all <ArrowRightIcon /></button></div>
                {projects.length ? projects.slice(0, 3).map(project => <div className="overview-project" key={project.id}><div><strong>{project.title}</strong><span>{project.status.replace("_", " ")}</span></div><div className="progress-track"><div style={{ width: `${project.progress}%` }} /></div><small>{project.progress}% Â· {project.completed_milestones}/{project.total_milestones} milestones</small></div>) : <div className="empty-state">No projects yet. Create your first project to start tracking real work.</div>}
              </div>
              <div className="growth-panel"><div className="section-title"><div><h2>Quick actions</h2><p>Keep the momentum going.</p></div></div>
                <button className="quick-action" onClick={() => setPage("missions")}><Target size={18}/><span><strong>Continue daily missions</strong><small>Follow your four-week learning path</small></span><ArrowRightIcon /></button>
                <button className="quick-action" onClick={() => setPage("projects")}><FolderKanban size={18}/><span><strong>Update a project</strong><small>Track milestones and deadlines</small></span><ArrowRightIcon /></button>
                <button className="quick-action" onClick={() => setPage("mentor")}><Brain size={18}/><span><strong>Ask your AI mentor</strong><small>Get guidance using your progress</small></span><ArrowRightIcon /></button>
              </div>
            </div>
          </section>
        ) : page === "profile" ? (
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
                    <div className="heading-icon"><UserRound size={20} /></div>
                    <div>
                      <h2>Personal information</h2>
                      <p>Tell us a little about yourself.</p>
                    </div>
                  </div>

                  <div className="form-grid">
                    <div className="field full">
                      <label>Full name</label>
                      <input value={profile.name} onChange={e => updateField("name", e.target.value)} placeholder="Enter your name" />
                    </div>
                    <div className="field full">
                      <label>College / University</label>
                      <input value={profile.college} onChange={e => updateField("college", e.target.value)} placeholder="Your institution" />
                    </div>
                    <div className="field">
                      <label>Degree</label>
                      <input value={profile.degree} onChange={e => updateField("degree", e.target.value)} placeholder="B.Tech" />
                    </div>
                    <div className="field">
                      <label>Branch / Specialisation</label>
                      <input value={profile.branch} onChange={e => updateField("branch", e.target.value)} placeholder="Computer Science" />
                    </div>
                    <div className="field">
                      <label>Current year</label>
                      <input value={profile.year} onChange={e => updateField("year", e.target.value)} placeholder="2nd Year" />
                    </div>
                    <div className="field">
                      <label>Current CGPA</label>
                      <input value={profile.cgpa} onChange={e => updateField("cgpa", e.target.value)} placeholder="8.72" />
                    </div>
                  </div>
                </div>

                <div className="panel">
                  <div className="panel-heading">
                    <div className="heading-icon"><BriefcaseBusiness size={20} /></div>
                    <div>
                      <h2>Career direction</h2>
                      <p>Where do you want your career to go?</p>
                    </div>
                  </div>
                  <div className="field">
                    <label>Target job role</label>
                    <input value={profile.target_role} onChange={e => updateField("target_role", e.target.value)} placeholder="e.g. AI Engineer, Software Developer" />
                  </div>
                  <div className="field">
                    <label>Areas of interest</label>
                    <textarea value={profile.interests} onChange={e => updateField("interests", e.target.value)} placeholder="What technologies or fields interest you?" rows={4} />
                  </div>
                </div>

                <div className="panel">
                  <div className="panel-heading">
                    <div className="heading-icon"><Code size={20} /></div>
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
                    <button onClick={addSkill}><Plus size={18} /> Add</button>
                  </div>
                  <div className="skills-list">
                    {profile.skills.map(skill => (
                      <div className="skill-tag" key={skill}>
                        {skill}
                        <button onClick={() => removeSkill(skill)}><X size={14} /></button>
                      </div>
                    ))}
                    {profile.skills.length === 0 && (
                      <p className="empty-skills">Your added skills will appear here.</p>
                    )}
                  </div>
                </div>

                <button className="save-button" onClick={saveProfile} disabled={saving}>
                  <Save size={18} />
                  {saving ? "Saving..." : "Save Career Profile"}
                </button>
              </div>

              <div className="side-column">
                <div className="panel summary-panel">
                  <div className="heading-icon"><GraduationCap size={22} /></div>
                  <p className="eyebrow">PROFILE OVERVIEW</p>
                  <h2>{profile.name || "Your Name"}</h2>
                  <p className="summary-college">{profile.college || "Your college will appear here"}</p>
                  <div className="summary-divider" />
                  <div className="summary-item"><span>Education</span><strong>{profile.degree || "Not added"}</strong></div>
                  <div className="summary-item"><span>Year</span><strong>{profile.year || "Not added"}</strong></div>
                  <div className="summary-item"><span>CGPA</span><strong>{profile.cgpa || "Not added"}</strong></div>
                  <div className="summary-item"><span>Skills added</span><strong>{profile.skills.length}</strong></div>
                </div>

                <div className="panel mentor-card">
                  <Brain size={26} />
                  <h2>Your AI mentor is ready.</h2>
                  <p>It can use your saved profile to give more relevant career guidance.</p>
                  <button className="mentor-open-button" onClick={() => setPage("mentor")}>
                    Open AI Mentor <MessageCircle size={15} />
                  </button>
                  <span>PROFILE-AWARE GUIDANCE</span>
                </div>
              </div>
            </div>

            <footer>CAREER OS <span>â€¢</span> Build skills. Build projects. Build your future.</footer>
          </section>
        ) : page === "missions" ? (
          <section className="missions-content">
            <div className="mentor-heading">
              <div>
                <p className="eyebrow">YOUR FOUR-WEEK LEARNING PATH</p>
                <h1>Daily Missions</h1>
                <p className="subtitle">Small, practical tasks that move you toward AI and robotics engineering.</p>
              </div>
              <div className="mission-total"><Trophy size={17} /> {missions.filter(item => item.completed).length}/{missions.length} completed</div>
            </div>

            <div className="mission-progress-panel">
              <div className="mission-progress-copy">
                <div><strong>Your overall progress</strong><span>{missions.length ? Math.round(missions.filter(item => item.completed).length / missions.length * 100) : 0}%</span></div>
                <div className="progress-track"><div style={{ width: `${missions.length ? missions.filter(item => item.completed).length / missions.length * 100 : 0}%` }} /></div>
                <small>Finish the work, not just the checklist. Each mission has a concrete deliverable.</small>
              </div>
            </div>

            <div className="week-tabs">
              {[1, 2, 3, 4].map(week => (
                <button key={week} className={selectedWeek === week ? "selected" : ""} onClick={() => setSelectedWeek(week)}>
                  <span>WEEK 0{week}</span>
                  <strong>{["Python + NumPy", "OpenCV", "C++", "Kinematics + Git"][week - 1]}</strong>
                  <small>{missions.filter(item => item.week === week && item.completed).length}/7 done</small>
                </button>
              ))}
            </div>

            {missionError && <div className="error-message">{missionError}</div>}
            <div className="mission-list">
              {missions.filter(item => item.week === selectedWeek).map(item => (
                <article className={`mission-card ${item.completed ? "is-complete" : ""}`} key={item.id}>
                  <button className="mission-check" onClick={() => toggleMission(item)} disabled={missionLoading} aria-label={item.completed ? "Mark incomplete" : "Mark complete"}>
                    {item.completed ? <CheckCircle2 size={23} /> : <Circle size={23} />}
                  </button>
                  <div className="mission-body">
                    <div className="mission-meta"><span>DAY {item.day}</span>{item.completed && <span className="completed-label">COMPLETED</span>}</div>
                    <h3>{item.title}</h3>
                    <p>{item.description}</p>
                    <div className="mission-deliverable"><strong>DELIVERABLE</strong><span>{item.deliverable}</span></div>
                  </div>
                </article>
              ))}
              {missions.length === 0 && <div className="panel">Missions are loading or unavailable. Check that the backend is running.</div>}
            </div>
            <div className="mission-note"><CalendarDays size={17} /> Complete missions at your own pace. Your progress is saved in the Career OS database.</div>
          </section>
        ) : page === "projects" ? (
          <section className="growth-content">
            <div className="growth-heading"><div><p className="eyebrow">TURN LEARNING INTO PROOF</p><h1>Project Tracker</h1><p className="subtitle">Break projects into milestones and track what is actually finished.</p></div></div>
            {projectError && <div className="error-message">{projectError}</div>}
            <form className="project-create growth-panel" onSubmit={createProject}>
              <div className="section-title"><div><h2>Create a project</h2><p>Start with a clear outcome and a target date.</p></div><FolderPlus size={21}/></div>
              <div className="project-form-grid"><input value={projectTitle} onChange={e => setProjectTitle(e.target.value)} placeholder="Project name" maxLength={120} required/><input type="date" value={projectDate} onChange={e => setProjectDate(e.target.value)}/><textarea value={projectDescription} onChange={e => setProjectDescription(e.target.value)} placeholder="What will this project achieve?" rows={2}/></div>
              <button className="primary-action" type="submit" disabled={projectSaving}>{projectSaving ? "Creating..." : "Create project"}</button>
            </form>
            <div className="project-grid">{projects.map(project => <article className="project-card growth-panel" key={project.id}>
              <div className="project-card-top"><div><span className={`status-pill ${project.status}`}>{project.status.replace("_", " ")}</span><h2>{project.title}</h2></div><button className="icon-button" onClick={() => deleteProject(project)} title="Delete project"><Trash2 size={16}/></button></div>
              {project.description && <p className="project-description">{project.description}</p>}
              <div className="project-progress-line"><strong>{project.progress}% complete</strong><span>{project.completed_milestones}/{project.total_milestones} milestones</span></div><div className="progress-track"><div style={{ width: `${project.progress}%` }}/></div>
              <div className="project-controls"><label>Status<select value={project.status} onChange={e => changeProjectStatus(project, e.target.value as Project["status"])}><option value="planning">Planning</option><option value="active">Active</option><option value="on_hold">On hold</option><option value="completed">Completed</option></select></label><span>{project.target_date ? `Target: ${project.target_date}` : "No deadline set"}</span></div>
              <div className="milestone-list"><strong>Milestones</strong>{project.milestones.map(milestone => <label className={`milestone-row ${milestone.completed ? "done" : ""}`} key={milestone.id}><input type="checkbox" checked={milestone.completed} onChange={() => toggleMilestone(project, milestone)}/><span>{milestone.title}</span></label>)}{project.milestones.length === 0 && <small className="muted-copy">Add your first milestone below.</small>}</div>
              <form className="milestone-add" onSubmit={e => { e.preventDefault(); addMilestone(project); }}><input value={milestoneInputs[project.id] || ""} onChange={e => setMilestoneInputs(prev => ({...prev, [project.id]: e.target.value}))} placeholder="Add a milestone"/><button type="submit"><Plus size={16}/></button></form>
            </article>)}{projects.length === 0 && <div className="growth-panel empty-state">No projects yet. Add your first project above.</div>}</div>
          </section>
        ) : page === "review" ? (
          <section className="growth-content">
            <div className="growth-heading"><div><p className="eyebrow">REFLECT, ADJUST, IMPROVE</p><h1>Weekly Review</h1><p className="subtitle">AI reviews recorded progress and proposes a more realistic next week.</p></div><button className="primary-action" onClick={generateReview} disabled={reviewLoading}><RefreshCw size={16} className={reviewLoading ? "spin" : ""}/>{reviewLoading ? "Generating..." : "Generate review"}</button></div>
            {reviewError && <div className="error-message">{reviewError}</div>}
            <div className="review-tools growth-panel"><div><h2>Adaptive learning plan</h2><p>Rebalance upcoming work using your completed missions, pending tasks and project milestones.</p></div><button className="secondary-action" onClick={adaptPlan} disabled={adaptLoading}><Sparkles size={16}/>{adaptLoading ? "Adapting..." : "Adapt my next 7 days"}</button></div>
            {adaptivePlan && <article className="review-card growth-panel"><div className="section-title"><h2>Your adjusted plan</h2><span className="ai-badge">AI GENERATED</span></div><p className="review-text">{adaptivePlan}</p></article>}
            {reviews.map(review => <article className="review-card growth-panel" key={review.id}><div className="section-title"><div><h2>Weekly progress report</h2><p>{review.week_start} to {review.week_end}</p></div><span className="ai-badge">SAVED REVIEW</span></div><p className="review-text">{review.content}</p></article>)}
            {reviews.length === 0 && !adaptivePlan && <div className="growth-panel empty-state">No weekly reviews yet. Generate one after updating your missions and project milestones.</div>}
          </section>
        ) : page === "github" ? (
          <section className="growth-content">
            <div className="growth-heading"><div><p className="eyebrow">TURN REPOSITORIES INTO EVIDENCE</p><h1>GitHub Analyzer</h1><p className="subtitle">Inspect public repository metadata, languages, structure and recent commits.</p></div></div>
            <form className="growth-panel launch-form" onSubmit={analyzeGithub}><input value={githubUrl} onChange={e => setGithubUrl(e.target.value)} placeholder="https://github.com/username/repository" required/><button className="primary-action" disabled={githubLoading}><Search size={16}/>{githubLoading ? "Analyzing..." : "Analyze repository"}</button></form>
            {githubError && <div className="error-message">{githubError}</div>}
            {githubReport && <div className="growth-panel launch-report"><div className="section-title"><div><h2>{githubReport.name}</h2><p>{githubReport.description}</p></div><a href={githubReport.url} target="_blank" rel="noreferrer"><ExternalLink size={16}/> Open GitHub</a></div><div className="stat-grid compact-stats"><div className="stat-card"><span>STARS</span><strong>{githubReport.stars}</strong></div><div className="stat-card"><span>FORKS</span><strong>{githubReport.forks}</strong></div><div className="stat-card"><span>DEFAULT BRANCH</span><strong>{githubReport.default_branch}</strong></div><div className="stat-card"><span>LAST UPDATED</span><strong>{githubReport.updated_at?.slice(0,10)}</strong></div></div><h3>Languages</h3><div className="launch-tags">{Object.entries(githubReport.languages || {}).map(([name, bytes]: any) => <span key={name}>{name} Â· {bytes.toLocaleString()} bytes</span>)}</div><h3>Repository root</h3><div className="launch-tags">{(githubReport.root_files || []).map((name: string) => <span key={name}>{name}</span>)}</div><h3>Recent commits</h3>{(githubReport.recent_commits || []).map((item: any, index: number) => <div className="launch-row" key={index}><strong>{item.message}</strong><small>{item.date?.slice(0,10)}</small></div>)}<p className="muted-copy">{githubReport.note}</p></div>}
          </section>
        ) : page === "resume" ? (
          <section className="growth-content"><div className="growth-heading"><div><p className="eyebrow">MAKE YOUR WORK LEGIBLE</p><h1>Resume Builder</h1><p className="subtitle">Build a clean, editable resume and export it through your browser's print-to-PDF.</p></div></div>{launchError && <div className="error-message">{launchError}</div>}{resumeMessage && <div className="success-message">{resumeMessage}</div>}<form className="growth-panel resume-form" onSubmit={saveResume}><label>Professional headline<input value={resume.headline} onChange={e => setResume({...resume, headline:e.target.value})} placeholder="CSE student | AI & Robotics"/></label><label>Profile summary<textarea rows={4} value={resume.summary} onChange={e => setResume({...resume, summary:e.target.value})} placeholder="A concise, evidence-based introduction"/></label><label>Education<textarea rows={3} value={resume.education} onChange={e => setResume({...resume, education:e.target.value})} placeholder="Degree, institution, dates, CGPA"/></label><label>Experience<textarea rows={4} value={resume.experience} onChange={e => setResume({...resume, experience:e.target.value})} placeholder="Internships, responsibilities and measurable outcomes"/></label><label>Projects<textarea rows={5} value={resume.projects} onChange={e => setResume({...resume, projects:e.target.value})} placeholder="Project name, technologies, what you built and results"/></label><label>Skills<textarea rows={3} value={resume.skills} onChange={e => setResume({...resume, skills:e.target.value})} placeholder="Python, C++, SQL..."/></label><label>Links<textarea rows={2} value={resume.links} onChange={e => setResume({...resume, links:e.target.value})} placeholder="GitHub, LinkedIn, portfolio"/></label><div className="launch-actions"><button className="primary-action" type="submit"><Save size={16}/> Save resume</button><button className="secondary-action" type="button" onClick={printResume}><Download size={16}/> Export PDF</button></div></form></section>
        ) : page === "internships" ? (
          <section className="growth-content"><div className="growth-heading"><div><p className="eyebrow">FROM DISCOVERY TO OFFER</p><h1>Internship Tracker</h1><p className="subtitle">Keep every application, next step and follow-up in one place.</p></div></div>{launchError && <div className="error-message">{launchError}</div>}<form className="growth-panel internship-form" onSubmit={addInternship}><div className="section-title"><div><h2>Add an opportunity</h2><p>Record the application before it disappears into a browser tab.</p></div></div><div className="launch-grid"><input placeholder="Company" required value={internshipForm.company} onChange={e=>setInternshipForm({...internshipForm,company:e.target.value})}/><input placeholder="Role" required value={internshipForm.role} onChange={e=>setInternshipForm({...internshipForm,role:e.target.value})}/><input placeholder="Location / Remote" value={internshipForm.location} onChange={e=>setInternshipForm({...internshipForm,location:e.target.value})}/><input placeholder="Job URL" value={internshipForm.url} onChange={e=>setInternshipForm({...internshipForm,url:e.target.value})}/><label>Applied on<input type="date" value={internshipForm.applied_on} onChange={e=>setInternshipForm({...internshipForm,applied_on:e.target.value})}/></label><label>Follow-up date<input type="date" value={internshipForm.follow_up} onChange={e=>setInternshipForm({...internshipForm,follow_up:e.target.value})}/></label><select value={internshipForm.status} onChange={e=>setInternshipForm({...internshipForm,status:e.target.value})}><option value="saved">Saved</option><option value="applied">Applied</option><option value="assessment">Assessment</option><option value="interview">Interview</option><option value="offer">Offer</option><option value="rejected">Rejected</option></select><textarea placeholder="Notes / next action" rows={2} value={internshipForm.notes} onChange={e=>setInternshipForm({...internshipForm,notes:e.target.value})}/></div><button className="primary-action" type="submit"><Plus size={16}/> Add application</button></form><div className="launch-list">{internships.map(item=><article className="growth-panel launch-card" key={item.id}><div className="section-title"><div><h2>{item.company}</h2><p>{item.role} Â· {item.location || "Location not specified"}</p></div><button className="icon-button" onClick={()=>removeInternship(item)}><Trash2 size={16}/></button></div><div className="launch-grid"><label>Status<select value={item.status} onChange={e=>changeInternship(item,{status:e.target.value})}><option value="saved">Saved</option><option value="applied">Applied</option><option value="assessment">Assessment</option><option value="interview">Interview</option><option value="offer">Offer</option><option value="rejected">Rejected</option></select></label><label>Follow-up<input type="date" value={item.follow_up} onChange={e=>changeInternship(item,{follow_up:e.target.value})}/></label></div>{item.notes && <p className="project-description">{item.notes}</p>}{item.url && <a href={item.url} target="_blank" rel="noreferrer">Open opportunity <ExternalLink size={13}/></a>}</article>)}{internships.length===0 && <div className="growth-panel empty-state">No applications tracked yet.</div>}</div></section>
        ) : page === "readiness" ? (
          <section className="growth-content"><div className="growth-heading"><div><p className="eyebrow">EVIDENCE, NOT EMPTY CONFIDENCE</p><h1>Career Readiness</h1><p className="subtitle">A transparent progress indicator based on what you have recorded in Career OS.</p></div><button className="secondary-action" onClick={refreshReadiness}><RefreshCw size={16}/> Refresh score</button></div>{readiness && <><div className="readiness-hero growth-panel"><div><span>CAREER READINESS INDEX</span><strong>{readiness.score}<small>/100</small></strong><p>{readiness.level}</p></div><div className="readiness-ring" style={{background:`conic-gradient(#a78bfa ${readiness.score*3.6}deg,#302c38 0deg)`}}><div>{readiness.score}%</div></div></div><div className="readiness-grid">{Object.entries(readiness.components || {}).map(([key,value]:any)=><div className="growth-panel readiness-item" key={key}><div><strong>{key.replaceAll("_"," ")}</strong><span>{value} points</span></div><div className="progress-track"><div style={{width:`${value/((readiness.components as Record<string,number>)[key] || 1)*100}%`}}/></div></div>)}</div><p className="muted-copy">{readiness.disclaimer}</p></>}</section>
        ) : (
          <section className="mentor-content">
            <div className="mentor-heading">
              <div>
                <p className="eyebrow">YOUR PERSONAL CAREER GUIDE</p>
                <h1>AI Career Mentor</h1>
                <p className="subtitle">A practical mentor that knows your saved career profile.</p>
              </div>
              <button className="clear-chat-button" onClick={clearHistory} disabled={chatMessages.length === 0}>
                <Trash2 size={16} /> Clear chat
              </button>
            </div>

            <div className="mentor-context">
              <div className="mentor-context-icon"><Sparkles size={18} /></div>
              <div>
                <strong>Profile context is connected</strong>
                <span>
                  {profile.name || "Your profile"} Â· {profile.target_role || "Target role not set"} Â· {profile.skills.length} skills
                </span>
              </div>
              <button onClick={() => setPage("profile")}>Edit profile</button>
            </div>

            <div className="chat-panel">
              <div className="chat-top">
                <div className="chat-bot-icon"><Bot size={20} /></div>
                <div>
                  <strong>Career OS Mentor</strong>
                  <span><i /> Gemini powered</span>
                </div>
              </div>

              <div className="chat-messages">
                {chatMessages.length === 0 && (
                  <div className="chat-empty">
                    <div className="chat-empty-icon"><Brain size={28} /></div>
                    <h2>Let's work on your career.</h2>
                    <p>Ask about skills, projects, internships, placements, or what you should focus on next.</p>
                    <div className="prompt-chips">
                      {[
                        "Assess my current placement readiness.",
                        "What should I learn next for my target role?",
                        "Suggest a project I can build with my current skills."
                      ].map(prompt => (
                        <button key={prompt} onClick={() => setChatInput(prompt)}>{prompt}</button>
                      ))}
                    </div>
                  </div>
                )}

                {chatMessages.map((item, index) => (
                  <div className={`chat-row ${item.role}`} key={item.id ?? `${item.role}-${index}`}>
                    {item.role === "assistant" && <div className="message-avatar"><Bot size={16} /></div>}
                    <div className="chat-bubble">
                      <span className="message-label">{item.role === "assistant" ? "CAREER OS MENTOR" : "YOU"}</span>
                      <p>{item.content}</p>
                    </div>
                  </div>
                ))}

                {chatLoading && (
                  <div className="chat-row assistant">
                    <div className="message-avatar"><Bot size={16} /></div>
                    <div className="chat-bubble typing-bubble">
                      <LoaderCircle size={17} className="spin" /> Thinking through your question...
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              {chatError && <div className="chat-error">{chatError}</div>}

              <form className="chat-composer" onSubmit={sendMessage}>
                <textarea
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                  placeholder="Ask your career mentor anything..."
                  rows={2}
                  maxLength={4000}
                  disabled={chatLoading}
                />
                <button type="submit" disabled={!chatInput.trim() || chatLoading}>
                  <Send size={17} />
                </button>
              </form>
              <div className="chat-footnote">Enter to send Â· Shift + Enter for a new line Â· Conversations are saved on this device.</div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default App;







