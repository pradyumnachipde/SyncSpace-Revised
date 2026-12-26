import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { FiPlus, FiUserPlus, FiCopy, FiTrash2, FiLogOut } from "react-icons/fi";
import api from "../api/axios";

export default function TeamsPage() {
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newTeamName, setNewTeamName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [showJoin, setShowJoin] = useState(false);

  const loadTeams = async () => {
    try {
      const { data } = await api.get("/teams/");
      setTeams(data.results || data);
    } catch {
      toast.error("Failed to load teams");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    api
      .get("/teams/")
      .then(({ data }) => {
        if (!cancelled) setTeams(data.results || data);
      })
      .catch(() => toast.error("Failed to load teams"))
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
      await api.post("/teams/", { name: newTeamName });
      toast.success("Team created");
      setNewTeamName("");
      setShowCreate(false);
      loadTeams();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Could not create team");
    }
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    try {
      await api.post("/teams/join/", { invite_code: inviteCode });
      toast.success("Joined team");
      setInviteCode("");
      setShowJoin(false);
      loadTeams();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Invalid invite code");
    }
  };

  const handleLeave = async (teamId) => {
    if (!window.confirm("Leave this team?")) return;
    try {
      await api.delete(`/teams/${teamId}/leave/`);
      toast.success("Left team");
      loadTeams();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Could not leave team");
    }
  };

  const handleDelete = async (teamId) => {
    if (!window.confirm("Delete this team and all its projects/issues?")) return;
    try {
      await api.delete(`/teams/${teamId}/`);
      toast.success("Team deleted");
      loadTeams();
    } catch (err) {
      toast.error(err.response?.data?.detail || "Only the owner can delete this team");
    }
  };

  const copyCode = (code) => {
    navigator.clipboard.writeText(code);
    toast.success("Invite code copied");
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Teams</h1>
          <p>Create a workspace or join one with a 6-character invite code</p>
        </div>
        <div className="header-actions">
          <button className="btn-secondary" onClick={() => setShowJoin(true)}>
            <FiUserPlus /> Join Team
          </button>
          <button className="btn-primary" onClick={() => setShowCreate(true)}>
            <FiPlus /> Create Team
          </button>
        </div>
      </div>

      {loading ? (
        <p>Loading teams...</p>
      ) : teams.length === 0 ? (
        <div className="card">
          <p style={{ color: "var(--muted)" }}>You are not in any teams yet.</p>
        </div>
      ) : (
        <div className="card-grid">
          {teams.map((team) => (
            <div key={team.id} className="card">
              <div className="card-header">
                <h3>{team.name}</h3>
                <span className="badge badge-task">{team.user_role}</span>
              </div>

              <div className="card-meta">
                <span>Members: <strong>{team.members_count}</strong></span>
                <span>Projects: <strong>{team.projects_count}</strong></span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <span style={{ fontSize: "0.82rem", color: "var(--muted)" }}>Invite Code:</span>
                <span className="code-badge">{team.invite_code}</span>
                <button className="btn-ghost" onClick={() => copyCode(team.invite_code)} title="Copy code">
                  <FiCopy />
                </button>
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.5rem", marginTop: "auto" }}>
                {team.user_role === "OWNER" ? (
                  <button className="btn-danger" onClick={() => handleDelete(team.id)}>
                    <FiTrash2 /> Delete
                  </button>
                ) : (
                  <button className="btn-secondary" onClick={() => handleLeave(team.id)}>
                    <FiLogOut /> Leave
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Create Team</h2>
            </div>
            <form onSubmit={handleCreate}>
              <div className="form-group">
                <label>Team Name</label>
                <input
                  type="text"
                  required
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  placeholder="e.g. Backend Squad"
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

      {showJoin && (
        <div className="modal-backdrop" onClick={() => setShowJoin(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Join Team</h2>
            </div>
            <form onSubmit={handleJoin}>
              <div className="form-group">
                <label>6-Character Invite Code</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="e.g. A1B2C3"
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowJoin(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary">Join</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}