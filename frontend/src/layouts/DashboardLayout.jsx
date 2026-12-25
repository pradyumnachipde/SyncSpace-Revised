import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { FiGrid, FiUsers, FiFolder, FiLogOut, FiLayers } from "react-icons/fi";
import { useAuth } from "../context/AuthContext";

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <FiLayers size={22} />
          <span>SyncTrack</span>
        </div>

        <nav className="nav-links">
          <NavLink to="/" end className={({ isActive }) => (isActive ? "active" : "")}>
            <FiGrid /> Dashboard
          </NavLink>
          <NavLink to="/teams" className={({ isActive }) => (isActive ? "active" : "")}>
            <FiUsers /> Teams
          </NavLink>
          <NavLink to="/projects" className={({ isActive }) => (isActive ? "active" : "")}>
            <FiFolder /> Projects
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div className="user-pill">
            <div className="avatar">{user?.username?.[0]?.toUpperCase()}</div>
            <div className="user-info">
              <span className="user-name">{user?.username}</span>
              <span className="user-email">{user?.email || "Member"}</span>
            </div>
          </div>
          <button className="btn-ghost logout-btn" onClick={handleLogout}>
            <FiLogOut /> Logout
          </button>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}