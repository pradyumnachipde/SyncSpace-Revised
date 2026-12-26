import { useCallback, useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import toast from "react-hot-toast";
import { FiPlus, FiArrowLeft, FiX, FiTrash2, FiMessageSquare } from "react-icons/fi";
import api from "../api/axios";

const COLUMNS = [
  { key: "TODO", label: "Todo" },
  { key: "IN_PROGRESS", label: "In Progress" },
  { key: "IN_REVIEW", label: "In Review" },
  { key: "DONE", label: "Done" },
];

export default function ProjectBoardPage() {
  const { projectId } = useParams();
  const [project, setProject] = useState(null);
  const [members, setMembers] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [filters, setFilters] = useState({ search: "", priority: "", type: "" });
  const [loading, setLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(false);
  const [newTask, setNewTask] = useState({
    title: "",
    description: "",
    type: "TASK",
    priority: "MEDIUM",
    status: "TODO",
    assignee: "",
    due_date: "",
  });

  const [activeTask, setActiveTask] = useState(null);
  const [commentBody, setCommentBody] = useState("");
  const [draggedTaskId, setDraggedTaskId] = useState(null);

  const fetchTasks = useCallback(async () => {
    const params = { project: projectId };
    if (filters.search) params.search = filters.search;
    if (filters.priority) params.priority = filters.priority;
    if (filters.type) params.type = filters.type;
    const { data } = await api.get("/tasks/", { params });
    setTasks(data.results || data);
  }, [projectId, filters]);

  useEffect(() => {
    let cancelled = false;
    api
      .get(`/projects/${projectId}/`)
      .then(async ({ data }) => {
        if (cancelled) return;
        setProject(data);
        const teamRes = await api.get(`/teams/${data.team}/`);
        if (!cancelled) setMembers(teamRes.data.members || []);
      })
      .catch(() => toast.error("Failed to load project"))
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  useEffect(() => {
    let cancelled = false;
    const params = { project: projectId };
    if (filters.search) params.search = filters.search;
    if (filters.priority) params.priority = filters.priority;
    if (filters.type) params.type = filters.type;

    api
      .get("/tasks/", { params })
      .then(({ data }) => {
        if (!cancelled) setTasks(data.results || data);
      })
      .catch(() => toast.error("Failed to load issues"));

    return () => {
      cancelled = true;
    };
  }, [projectId, filters]);

  const handleCreateTask = async (e) => {
    e.preventDefault();
    try {
      await api.post("/tasks/", {
        ...newTask,
        project: Number(projectId),
        assignee: newTask.assignee ? Number(newTask.assignee) : null,
        due_date: newTask.due_date || null,
      });
      toast.success("Issue created");
      setShowCreate(false);
      setNewTask({
        title: "",
        description: "",
        type: "TASK",
        priority: "MEDIUM",
        status: "TODO",
        assignee: "",
        due_date: "",
      });
      fetchTasks();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Could not create issue");
    }
  };

  const openTaskDetail = async (taskId) => {
    try {
      const { data } = await api.get(`/tasks/${taskId}/`);
      setActiveTask(data);
    } catch {
      toast.error("Failed to load issue details");
    }
  };

  const handleUpdateField = async (taskId, patch) => {
    try {
      await api.patch(`/tasks/${taskId}/`, patch);
      fetchTasks();
      if (activeTask?.id === taskId) {
        const { data } = await api.get(`/tasks/${taskId}/`);
        setActiveTask(data);
      }
    } catch {
      toast.error("Update failed");
    }
  };

  const handleDeleteTask = async (taskId) => {
    if (!window.confirm("Delete this issue?")) return;
    try {
      await api.delete(`/tasks/${taskId}/`);
      toast.success("Issue deleted");
      setActiveTask(null);
      fetchTasks();
    } catch {
      toast.error("Could not delete issue");
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentBody.trim() || !activeTask) return;
    try {
      await api.post("/comments/", { task: activeTask.id, body: commentBody });
      setCommentBody("");
      const { data } = await api.get(`/tasks/${activeTask.id}/`);
      setActiveTask(data);
      fetchTasks();
    } catch {
      toast.error("Could not post comment");
    }
  };

  const handleDrop = async (targetStatus) => {
    if (!draggedTaskId) return;
    const task = tasks.find((t) => t.id === draggedTaskId);
    setDraggedTaskId(null);
    if (!task || task.status === targetStatus) return;

    const prevTasks = [...tasks];
    setTasks((cur) =>
      cur.map((t) => (t.id === task.id ? { ...t, status: targetStatus } : t))
    );
    try {
      await api.patch(`/tasks/${task.id}/`, { status: targetStatus });
    } catch {
      setTasks(prevTasks);
      toast.error("Failed to move issue");
    }
  };

  if (loading) return <p>Loading board...</p>;

  return (
    <div>
      <div className="page-header">
        <div>
          <Link to="/projects" className="btn-ghost" style={{ paddingLeft: 0, marginBottom: "0.25rem" }}>
            <FiArrowLeft /> Back to Projects
          </Link>
          <h1>{project?.name}</h1>
          <p>{project?.team_name} · Drag cards across columns to update status</p>
        </div>
        <button className="btn-primary" onClick={() => setShowCreate(true)}>
          <FiPlus /> New Issue
        </button>
      </div>

      <div className="filter-bar">
        <input
          type="text"
          placeholder="Search issues..."
          value={filters.search}
          onChange={(e) => setFilters({ ...filters, search: e.target.value })}
        />
        <select
          value={filters.type}
          onChange={(e) => setFilters({ ...filters, type: e.target.value })}
        >
          <option value="">All Types</option>
          <option value="BUG">Bug</option>
          <option value="FEATURE">Feature</option>
          <option value="TASK">Task</option>
        </select>
        <select
          value={filters.priority}
          onChange={(e) => setFilters({ ...filters, priority: e.target.value })}
        >
          <option value="">All Priorities</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>
      </div>

      <div className="kanban-board">
        {COLUMNS.map((col) => {
          const colTasks = tasks.filter((t) => t.status === col.key);
          return (
            <div
              key={col.key}
              className="kanban-col"
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDrop(col.key)}
            >
              <div className="kanban-col-header">
                <span>{col.label}</span>
                <span className="count-pill">{colTasks.length}</span>
              </div>

              {colTasks.map((task) => (
                <div
                  key={task.id}
                  className="task-card"
                  draggable
                  onDragStart={() => setDraggedTaskId(task.id)}
                  onClick={() => openTaskDetail(task.id)}
                >
                  <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                    <span className={`badge badge-${task.type.toLowerCase()}`}>{task.type}</span>
                    <span className={`badge badge-${task.priority.toLowerCase()}`}>{task.priority}</span>
                  </div>
                  <div className="task-card-title">{task.title}</div>
                  <div className="task-card-footer">
                    <span>{task.assignee_detail?.username || "Unassigned"}</span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                      <FiMessageSquare size={12} /> {task.comments_count}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          );
        })}
      </div>

      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>New Issue</h2>
              <button className="btn-ghost" onClick={() => setShowCreate(false)}><FiX /></button>
            </div>
            <form onSubmit={handleCreateTask}>
              <div className="form-group">
                <label>Title</label>
                <input
                  type="text"
                  required
                  value={newTask.title}
                  onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                  placeholder="Short issue summary"
                />
              </div>
              <div className="form-group">
                <label>Description</label>
                <textarea
                  rows={3}
                  value={newTask.description}
                  onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Type</label>
                  <select value={newTask.type} onChange={(e) => setNewTask({ ...newTask, type: e.target.value })}>
                    <option value="TASK">Task</option>
                    <option value="BUG">Bug</option>
                    <option value="FEATURE">Feature</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Priority</label>
                  <select value={newTask.priority} onChange={(e) => setNewTask({ ...newTask, priority: e.target.value })}>
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                  </select>
                </div>
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Assignee</label>
                  <select value={newTask.assignee} onChange={(e) => setNewTask({ ...newTask, assignee: e.target.value })}>
                    <option value="">Unassigned</option>
                    {members.map((m) => (
                      <option key={m.user.id} value={m.user.id}>{m.user.username}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label>Due Date</label>
                  <input
                    type="date"
                    value={newTask.due_date}
                    onChange={(e) => setNewTask({ ...newTask, due_date: e.target.value })}
                  />
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowCreate(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Create Issue</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeTask && (
        <div className="modal-backdrop" onClick={() => setActiveTask(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>{activeTask.title}</h2>
              <button className="btn-ghost" onClick={() => setActiveTask(null)}><FiX /></button>
            </div>

            <p style={{ fontSize: "0.9rem", color: "var(--muted)", marginBottom: "1rem" }}>
              {activeTask.description || "No description provided."}
            </p>

            <div className="form-row">
              <div className="form-group">
                <label>Status</label>
                <select
                  value={activeTask.status}
                  onChange={(e) => handleUpdateField(activeTask.id, { status: e.target.value })}
                >
                  {COLUMNS.map((c) => (
                    <option key={c.key} value={c.key}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Priority</label>
                <select
                  value={activeTask.priority}
                  onChange={(e) => handleUpdateField(activeTask.id, { priority: e.target.value })}
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                </select>
              </div>
            </div>

            <div className="form-group">
              <label>Assignee</label>
              <select
                value={activeTask.assignee || ""}
                onChange={(e) =>
                  handleUpdateField(activeTask.id, {
                    assignee: e.target.value ? Number(e.target.value) : null,
                  })
                }
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.user.id} value={m.user.id}>{m.user.username}</option>
                ))}
              </select>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end" }}>
              <button className="btn-danger" onClick={() => handleDeleteTask(activeTask.id)}>
                <FiTrash2 /> Delete Issue
              </button>
            </div>

            <hr className="divider" />

            <h3 style={{ marginBottom: "0.6rem" }}>Comments</h3>
            <div className="feed-list" style={{ marginBottom: "0.75rem" }}>
              {activeTask.comments?.length ? (
                activeTask.comments.map((c) => (
                  <div key={c.id} className="feed-item">
                    <strong>{c.author?.username}</strong>: {c.body}
                    <div className="feed-time">{new Date(c.created_at).toLocaleString()}</div>
                  </div>
                ))
              ) : (
                <p style={{ fontSize: "0.85rem", color: "var(--muted)" }}>No comments yet.</p>
              )}
            </div>

            <form onSubmit={handleAddComment} style={{ display: "flex", gap: "0.5rem" }}>
              <input
                type="text"
                placeholder="Write a comment..."
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
              />
              <button type="submit" className="btn-primary">Post</button>
            </form>

            <hr className="divider" />

            <h3 style={{ marginBottom: "0.6rem" }}>Activity Log</h3>
            <div className="feed-list">
              {activeTask.activity_logs?.map((log) => (
                <div key={log.id} className="feed-item">
                  <strong>{log.actor?.username || "System"}</strong> {log.action_text}
                  <div className="feed-time">{new Date(log.created_at).toLocaleString()}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}