import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { FiArrowRight } from "react-icons/fi";
import api from "../api/axios";
import { useAuth } from "../context/useAuth";

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get("/dashboard/")
      .then(({ data }) => setStats(data))
      .catch(() => toast.error("Failed to load dashboard stats"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p>Loading dashboard...</p>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Welcome, {user?.first_name || user?.username}</h1>
          <p>Overview of your teams, projects, and active issues</p>
        </div>
        <div className="header-actions">
          <Link to="/teams" className="btn-secondary">Manage Teams</Link>
          <Link to="/projects" className="btn-primary">
            View Projects <FiArrowRight />
          </Link>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="label">Total Teams</div>
          <div className="value">{stats?.total_teams ?? 0}</div>
        </div>
        <div className="stat-card">
          <div className="label">Total Projects</div>
          <div className="value">{stats?.total_projects ?? 0}</div>
        </div>
        <div className="stat-card">
          <div className="label">Total Issues</div>
          <div className="value">{stats?.total_tasks ?? 0}</div>
        </div>
        <div className="stat-card">
          <div className="label">Completed</div>
          <div className="value">{stats?.completed_tasks ?? 0}</div>
        </div>
      </div>

      <div className="card-grid" style={{ gridTemplateColumns: "1fr 1fr", marginBottom: "1.5rem" }}>
        <div className="card">
          <h3>Issues by Status</h3>
          <div className="card-meta" style={{ flexDirection: "column", gap: "0.4rem" }}>
            <div>Todo: <strong>{stats?.by_status?.TODO ?? 0}</strong></div>
            <div>In Progress: <strong>{stats?.by_status?.IN_PROGRESS ?? 0}</strong></div>
            <div>In Review: <strong>{stats?.by_status?.IN_REVIEW ?? 0}</strong></div>
            <div>Done: <strong>{stats?.by_status?.DONE ?? 0}</strong></div>
          </div>
        </div>

        <div className="card">
          <h3>Issues by Type & Priority</h3>
          <div className="card-meta" style={{ flexDirection: "column", gap: "0.4rem" }}>
            <div>Bugs: <strong>{stats?.by_type?.BUG ?? 0}</strong> | Features: <strong>{stats?.by_type?.FEATURE ?? 0}</strong> | Tasks: <strong>{stats?.by_type?.TASK ?? 0}</strong></div>
            <div>High: <strong>{stats?.by_priority?.HIGH ?? 0}</strong> | Medium: <strong>{stats?.by_priority?.MEDIUM ?? 0}</strong> | Low: <strong>{stats?.by_priority?.LOW ?? 0}</strong></div>
          </div>
        </div>
      </div>

      <div className="card">
        <h3>Recent Activity</h3>
        {stats?.recent_activity?.length ? (
          <div className="feed-list">
            {stats.recent_activity.map((item) => (
              <div key={item.id} className="feed-item">
                <strong>{item.actor?.username || "Someone"}</strong> {item.action_text}
                <div className="feed-time">
                  {new Date(item.created_at).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
            No activity yet. Create a team and project to get started.
          </p>
        )}
      </div>
    </div>
  );
}