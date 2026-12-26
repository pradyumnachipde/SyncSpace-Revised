import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { FiPlus, FiArrowRight, FiTrash2 } from "react-icons/fi";
import api from "../api/axios";

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    team: "",
    name: "",
    description: "",
    deadline: "",
  });

  const loadData = async () => {
    try {
      const [projRes, teamRes] = await Promise.all([
        api.get("/projects/"),
        api.get("/teams/"),
      ]);
      const projList = projRes.data.results || projRes.data;
      const teamList = teamRes.data.results || teamRes.data;
      setProjects(projList);
      setTeams(teamList);
      if (teamList.length && !form.team) {
        setForm((prev) => ({ ...prev, team: String(teamList[0].id) }));
      }
    } catch {
      toast.error("Failed to load projects");
    } finally {
      setLoading(false);
    }
  };

 useEffect(() => {
    let cancelled = false;
    Promise.all([api.get("/projects/"), api.get("/teams/")])
      .then(([projRes, teamRes]) => {
        if (cancelled) return;
        const projList = projRes.data.results || projRes.data;
        const teamList = teamRes.data.results || teamRes.data;
        setProjects(projList);
        setTeams(teamList);
        if (teamList.length) {
          setForm((prev) =>
            prev.team ? prev : { ...prev, team: String(teamList[0].id) }
          );
        }
      })
      .catch(() => toast.error("Failed to load projects"))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post("/projects/", {
        ...form,
        team: Number(form.team),
        deadline: form.deadline || null,
      });
      toast.success("Project created");
      setShowCreate(false);
      setForm({ team: teams[0]?.id ? String(teams[0].id) : "", name: "", description: "", deadline: "" });
      loadData();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Could not create project");
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this project and all its issues?")) return;
    try {
      await api.delete(`/projects/${id}/`);
      toast.success("Project deleted");
      loadData();
    } catch {
      toast.error("Could not delete project");
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Projects</h1>
          <p>Select a project to open its Kanban issue board</p>
        </div>
        <button
          className="btn-primary"
          onClick={() => {
            if (teams.length === 0) {
              toast.error("Create or join a team first");
              return;
            }
            setShowCreate(true);
          }}
        >
          <FiPlus /> New Project
        </button>
      </div>

      {loading ? (
        <p>Loading projects...</p>
      ) : projects.length === 0 ? (
        <div className="card">
          <p style={{ color: "var(--muted)" }}>No projects yet. Create one to start tracking issues.</p>
        </div>
      ) : (
        <div className="card-grid">
          {projects.map((project) => (
            <div key={project.id} className="card">
              <div className="card-header">
                <h3>{project.name}</h3>
                <span className="badge badge-feature">{project.team_name}</span>
              </div>
              <p style={{ fontSize: "0.88rem", color: "var(--muted)" }}>
                {project.description || "No description"}
              </p>
              <div className="card-meta">
                <span>Issues: <strong>{project.tasks_count}</strong></span>
                <span>Done: <strong>{project.done_tasks_count}</strong></span>
                {project.deadline && <span>Due: <strong>{project.deadline}</strong></span>}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "auto" }}>
                <button className="btn-ghost" onClick={() => handleDelete(project.id)} title="Delete project">
                  <FiTrash2 />
                </button>
                <Link to={`/projects/${project.id}`} className="btn-primary">
                  Open Board <FiArrowRight />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>New Project</h2>
            </div>
            <form onSubmit={handleCreate}>
              <div className="form-group">
                <label>Team</label>
                <select
                  required
                  value={form.team}
                  onChange={(e) => setForm({ ...form, team: e.target.value })}
                >
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Project Name</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Mobile App v2"
                />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Short project summary"
                />
              </div>
              <div className="form-group">
                <label>Deadline (Optional)</label>
                <input
                  type="date"
                  value={form.deadline}
                  onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowCreate(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">Create</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}