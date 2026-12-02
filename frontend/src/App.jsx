import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Circle, ClipboardList, LogOut, Plus, Trash2, FolderKanban } from "lucide-react";
import api from "./api";

function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setError("");
    try {
      if (mode === "register") {
        await api.post("/auth/register", { name, email, password });
      }
      const result = await api.post("/auth/login", { email, password });
      localStorage.setItem("taskflow_token", result.data.access_token);
      onAuth();
    } catch (err) {
      setError(err.response?.data?.detail || "Unable to authenticate. Check that the API is running.");
    }
  }

  return <main className="auth-wrap">
    <section className="auth-card">
      <div className="brand-mark"><ClipboardList size={24}/></div>
      <p className="eyebrow">YOUR WORKSPACE</p>
      <h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
      <p className="muted">Plan clearly. Execute confidently.</p>
      <form onSubmit={submit}>
        {mode === "register" && <label>Name<input required minLength="2" value={name} onChange={e=>setName(e.target.value)} placeholder="Your name"/></label>}
        <label>Email<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/></label>
        <label>Password<input required minLength="8" type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters"/></label>
        {error && <p className="error">{error}</p>}
        <button className="primary full" type="submit">{mode === "login" ? "Sign in" : "Create account"}</button>
      </form>
      <p className="switch">{mode === "login" ? "New to TaskFlow?" : "Already have an account?"} <button className="link" onClick={()=>{setMode(mode==="login"?"register":"login");setError("");}}>{mode==="login"?"Create account":"Sign in"}</button></p>
    </section>
  </main>;
}

function App() {
  const [authenticated, setAuthenticated] = useState(Boolean(localStorage.getItem("taskflow_token")));
  const [projects, setProjects] = useState([]);
  const [selected, setSelected] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [projectName, setProjectName] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [priority, setPriority] = useState("medium");
  const [statusFilter, setStatusFilter] = useState("all");
  const [error, setError] = useState("");

  async function loadProjects() {
    const res = await api.get("/projects");
    setProjects(res.data);
    if (res.data.length && !selected) setSelected(res.data[0]);
    if (selected && !res.data.some(p => p.id === selected.id)) setSelected(res.data[0] || null);
  }

  async function loadTasks(projectId) {
    if (!projectId) { setTasks([]); return; }
    const res = await api.get(`/projects/${projectId}/tasks`);
    setTasks(res.data);
  }

  useEffect(() => {
    if (authenticated) loadProjects().catch(handleError);
  }, [authenticated]);

  useEffect(() => {
    if (authenticated) loadTasks(selected?.id).catch(handleError);
  }, [authenticated, selected?.id]);

  function handleError(err) {
    setError(err.response?.data?.detail || "Something went wrong. Check the backend and try again.");
  }

  async function addProject(e) {
    e.preventDefault();
    if (!projectName.trim()) return;
    try {
      const res = await api.post("/projects", { name: projectName.trim(), description: "" });
      setProjects(prev => [res.data, ...prev]);
      setSelected(res.data);
      setProjectName("");
      setError("");
    } catch (err) { handleError(err); }
  }

  async function addTask(e) {
    e.preventDefault();
    if (!selected || !taskTitle.trim()) return;
    try {
      await api.post(`/projects/${selected.id}/tasks`, {
        title: taskTitle.trim(), priority, status: "todo", description: ""
      });
      setTaskTitle("");
      await loadTasks(selected.id);
      setError("");
    } catch (err) { handleError(err); }
  }

  async function changeStatus(task, nextStatus) {
    try {
      await api.put(`/tasks/${task.id}`, { status: nextStatus });
      await loadTasks(selected.id);
    } catch (err) { handleError(err); }
  }

  async function deleteTask(taskId) {
    try {
      await api.delete(`/tasks/${taskId}`);
      await loadTasks(selected.id);
    } catch (err) { handleError(err); }
  }

  async function deleteProject(projectId) {
    if (!window.confirm("Delete this project and all its tasks?")) return;
    try {
      await api.delete(`/projects/${projectId}`);
      const remaining = projects.filter(p => p.id !== projectId);
      setProjects(remaining);
      setSelected(remaining[0] || null);
    } catch (err) { handleError(err); }
  }

  function logout() {
    localStorage.removeItem("taskflow_token");
    setAuthenticated(false);
    setProjects([]);
    setTasks([]);
    setSelected(null);
  }

  const visibleTasks = useMemo(() => tasks.filter(t => statusFilter === "all" || t.status === statusFilter), [tasks, statusFilter]);
  const completed = tasks.filter(t => t.status === "completed").length;

  if (!authenticated) return <AuthScreen onAuth={()=>setAuthenticated(true)}/>;

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark"><ClipboardList size={21}/></span><span>TaskFlow</span></div>
      <p className="side-label">WORKSPACE</p>
      <div className="side-heading"><span>Projects</span><span className="count">{projects.length}</span></div>
      <div className="project-list">
        {projects.map(p=><button key={p.id} className={`project-item ${selected?.id===p.id?"active":""}`} onClick={()=>setSelected(p)}><FolderKanban size={16}/><span>{p.name}</span></button>)}
        {!projects.length && <p className="muted small">Create your first project.</p>}
      </div>
      <form className="new-project" onSubmit={addProject}>
        <input value={projectName} onChange={e=>setProjectName(e.target.value)} placeholder="New project name"/>
        <button className="icon-button" title="Add project" type="submit"><Plus size={18}/></button>
      </form>
      <div className="sidebar-bottom"><span className="online-dot"></span> Local development workspace <button className="logout" onClick={logout} title="Sign out"><LogOut size={16}/></button></div>
    </aside>

    <main className="main-content">
      <header className="topbar"><div><p className="eyebrow">TASK MANAGEMENT</p><h1>{selected?.name || "Your workspace"}</h1></div><div className="avatar">TF</div></header>
      {error && <div className="notice error">{error}<button onClick={()=>setError("")}>Dismiss</button></div>}
      <section className="stats">
        <div className="stat-card"><span className="stat-icon purple"><ClipboardList size={18}/></span><div><p>Total tasks</p><strong>{tasks.length}</strong></div></div>
        <div className="stat-card"><span className="stat-icon green"><CheckCircle2 size={18}/></span><div><p>Completed</p><strong>{completed}</strong></div></div>
        <div className="stat-card"><span className="stat-icon amber"><Circle size={18}/></span><div><p>Remaining</p><strong>{tasks.length-completed}</strong></div></div>
      </section>

      <section className="task-panel">
        <div className="panel-head"><div><h2>Tasks</h2><p className="muted">Keep your project moving forward.</p></div>
          {selected && <button className="danger-outline" onClick={()=>deleteProject(selected.id)} title="Delete project"><Trash2 size={15}/> Delete project</button>}
        </div>
        <form className="task-form" onSubmit={addTask}>
          <input value={taskTitle} onChange={e=>setTaskTitle(e.target.value)} placeholder={selected?"Add a task to this project...":"Create a project first"} disabled={!selected}/>
          <select value={priority} onChange={e=>setPriority(e.target.value)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select>
          <button className="primary" type="submit" disabled={!selected || !taskTitle.trim()}><Plus size={17}/> Add task</button>
        </form>
        <div className="filters">
          {["all","todo","in_progress","completed"].map(s=><button key={s} className={statusFilter===s?"filter active-filter":"filter"} onClick={()=>setStatusFilter(s)}>{s==="all"?"All":s==="todo"?"To do":s==="in_progress"?"In progress":"Completed"}</button>)}
        </div>
        <div className="tasks">
          {visibleTasks.map(task=><article className={`task-row ${task.status==="completed"?"is-complete":""}`} key={task.id}>
            <button className="complete-button" title="Mark completed" onClick={()=>changeStatus(task, task.status==="completed"?"todo":"completed")}>{task.status==="completed"?<CheckCircle2 size={20}/>:<Circle size={20}/>}</button>
            <div className="task-info"><strong>{task.title}</strong><span>{task.description || "No description"}</span></div>
            <span className={`priority ${task.priority}`}>{task.priority}</span>
            <select className="status-select" value={task.status} onChange={e=>changeStatus(task,e.target.value)}><option value="todo">To do</option><option value="in_progress">In progress</option><option value="completed">Completed</option></select>
            <button className="icon-button delete-task" title="Delete task" onClick={()=>deleteTask(task.id)}><Trash2 size={16}/></button>
          </article>)}
          {!visibleTasks.length && <div className="empty"><div className="empty-icon"><ClipboardList size={25}/></div><h3>{tasks.length?"No tasks in this filter":"Nothing on your list yet"}</h3><p className="muted">{tasks.length?"Try another status filter.":"Add a task above to get started."}</p></div>}
        </div>
      </section>
      <footer>TaskFlow · Built for reliable work, one task at a time.</footer>
    </main>
  </div>;
}

export default App;
