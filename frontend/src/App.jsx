import { useEffect, useState } from "react";
import { Routes, Route, Navigate, useNavigate } from "react-router-dom";
import api from "./api";

function Auth({ mode, onAuth }) {
  const [form, setForm] = useState({name:"", email:"", password:"", role:"CUSTOMER"});
  const [error, setError] = useState("");
  const nav = useNavigate();
  const update = e => setForm({...form, [e.target.name]:e.target.value});
  async function submit(e) {
    e.preventDefault(); setError("");
    try {
      const {data} = await api.post(mode === "register" ? "/auth/register" : "/auth/login", form);
      localStorage.setItem("token", data.access_token);
      onAuth(data.user);
      nav(data.user.role === "AGENT" ? "/agent" : "/customer");
    } catch (err) { setError(err.response?.data?.detail || "Request failed"); }
  }
  return <main className="auth card"><h1>{mode === "register" ? "Create account" : "Welcome back"}</h1>
    <form onSubmit={submit}>
      {mode === "register" && <input name="name" placeholder="Full name" value={form.name} onChange={update} required />}
      <input name="email" type="email" placeholder="Email" value={form.email} onChange={update} required />
      <input name="password" type="password" placeholder="Password (8+ characters)" value={form.password} onChange={update} minLength="8" required />
      {mode === "register" && <select name="role" value={form.role} onChange={update}><option value="CUSTOMER">Customer</option><option value="AGENT">Agent</option></select>}
      <button>{mode === "register" ? "Register" : "Login"}</button>
    </form>
    {error && <p className="error">{error}</p>}
    <p className="muted"><a href={mode === "register" ? "/login" : "/register"}>{mode === "register" ? "Already registered? Login" : "New here? Register"}</a></p>
  </main>;
}

function Dashboard({ user, onLogout }) {
  const [tickets, setTickets] = useState([]);
  const [agents, setAgents] = useState([]);
  const [form, setForm] = useState({title:"", description:""});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const customer = user.role === "CUSTOMER";

  async function load() {
    try {
      const {data} = await api.get(customer ? "/tickets/my-tickets" : "/agent/tickets");
      setTickets(data);
      if (!customer) { const a = await api.get("/agent/agents"); setAgents(a.data); }
    } catch (e) { setError(e.response?.data?.detail || "Could not load tickets"); }
  }
  useEffect(() => { load(); }, []);

  async function createTicket(e) {
    e.preventDefault(); setError(""); setMessage("");
    try { await api.post("/tickets", form); setForm({title:"",description:""}); setMessage("Ticket created."); load(); }
    catch (e) { setError(e.response?.data?.detail || "Could not create ticket"); }
  }
  async function updateStatus(id, status) {
    try { await api.patch(`/tickets/${id}/status`, {status}); setMessage("Status updated."); load(); }
    catch (e) { setError(e.response?.data?.detail || "Update failed"); }
  }
  async function reassign(id) {
    const new_agent_id = Number(document.getElementById(`agent-${id}`).value);
    if (!new_agent_id) return setError("Select another agent.");
    try { await api.post(`/tickets/${id}/reassign`, {new_agent_id}); setMessage("Ticket reassigned. It cannot be reassigned again."); load(); }
    catch (e) { setError(e.response?.data?.detail || "Reassignment failed"); }
  }
  return <main className="dashboard">
    <header><div><p className="eyebrow">SUPPORT DESK</p><h1>{customer ? "Customer dashboard" : "Agent dashboard"}</h1><p className="muted">Signed in as {user.name} · {user.role}</p></div><button className="secondary" onClick={onLogout}>Log out</button></header>
    {message && <p className="success">{message}</p>}{error && <p className="error">{error}</p>}
    {customer && <section className="card"><h2>Raise a ticket</h2><form onSubmit={createTicket}>
      <input placeholder="Issue title" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} required />
      <textarea placeholder="Describe your issue" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} required />
      <button>Create ticket</button>
    </form></section>}
    <section className="card"><h2>{customer ? "My tickets" : "Assigned tickets"}</h2>
      {tickets.length === 0 ? <p className="muted">No tickets found.</p> : <div className="ticket-list">{tickets.map(t=><article className="ticket" key={t.id}>
        <div><span className="tag">#{t.id} · {t.status}</span><h3>{t.title}</h3><p>{t.description}</p><small>Reassignments: {t.reassignment_count}/1</small></div>
        {!customer && <div className="actions"><select defaultValue={t.status} onChange={e=>updateStatus(t.id,e.target.value)}><option>OPEN</option><option>IN_PROGRESS</option><option>RESOLVED</option><option>CLOSED</option></select>
          {t.reassignment_count === 0 && <><select id={`agent-${t.id}`} defaultValue=""><option value="">Choose agent</option>{agents.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select><button className="secondary" onClick={()=>reassign(t.id)}>Reassign once</button></>}
          {t.reassignment_count === 1 && <small className="muted">Reassignment limit reached</small>}
        </div>}
      </article>)}</div>}
    </section>
  </main>;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) { setChecking(false); return; }
    api.get("/auth/me").then(r=>setUser(r.data)).catch(()=>localStorage.removeItem("token")).finally(()=>setChecking(false));
  }, []);
  function logout() { localStorage.removeItem("token"); setUser(null); }
  if (checking) return <p className="loading">Loading…</p>;
  return <Routes>
    <Route path="/login" element={user ? <Navigate to={user.role==="AGENT"?"/agent":"/customer"}/> : <Auth mode="login" onAuth={setUser}/>}/>
    <Route path="/register" element={user ? <Navigate to={user.role==="AGENT"?"/agent":"/customer"}/> : <Auth mode="register" onAuth={setUser}/>}/>
    <Route path="/customer" element={user?.role==="CUSTOMER" ? <Dashboard user={user} onLogout={logout}/> : <Navigate to="/login"/>}/>
    <Route path="/agent" element={user?.role==="AGENT" ? <Dashboard user={user} onLogout={logout}/> : <Navigate to="/login"/>}/>
    <Route path="*" element={<Navigate to={user ? (user.role==="AGENT"?"/agent":"/customer") : "/login"}/>}/>
  </Routes>;
}
