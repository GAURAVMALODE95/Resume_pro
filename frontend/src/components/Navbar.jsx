import { Link, useNavigate, useLocation } from "react-router-dom";
import { useApp } from "@/context/AppContext";

export default function Navbar() {
  const { user, logout } = useApp();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate("/auth");
  };

  const initial = user?.email?.[0]?.toUpperCase() || "U";

  const NavLink = ({ to, children, testid }) => {
    const active = location.pathname === to;
    return (
      <Link
        to={to}
        data-testid={testid}
        className={`bh-eyebrow px-3 py-2 border-2 border-transparent hover:border-black transition-colors ${
          active ? "bg-bauhaus-yellow border-black" : ""
        }`}
      >
        {children}
      </Link>
    );
  };

  return (
    <header
      data-testid="main-navbar"
      className="border-b-[3px] border-black bg-bauhaus-paper sticky top-0 z-30"
    >
      <div className="max-w-[1400px] mx-auto px-6 lg:px-10 h-16 flex items-center justify-between">
        <Link
          to={user ? "/dashboard" : "/auth"}
          data-testid="logo-link"
          className="flex items-center gap-3 group"
        >
          <div className="relative w-8 h-8">
            <div className="absolute inset-0 bg-bauhaus-red border-2 border-black" />
            <div className="absolute -right-2 -bottom-2 w-5 h-5 bg-bauhaus-blue border-2 border-black" />
          </div>
          <span className="text-xl font-bold tracking-tight uppercase">
            Resume<span className="bg-black text-white px-1">Forge</span>
          </span>
        </Link>

        <nav className="flex items-center gap-2">
          {user && (
            <>
              <NavLink to="/dashboard" testid="nav-dashboard">
                Dashboard
              </NavLink>
              <NavLink to="/my-resumes" testid="nav-my-resumes">
                My Resumes
              </NavLink>
            </>
          )}
        </nav>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <div
                data-testid="user-avatar"
                className="w-10 h-10 bg-bauhaus-yellow border-2 border-black flex items-center justify-center font-bold text-lg"
                title={user.email}
              >
                {initial}
              </div>
              <button
                data-testid="logout-btn"
                onClick={handleLogout}
                className="bh-eyebrow px-3 py-2 border-2 border-black bg-white hover:bg-bauhaus-red hover:text-white transition-colors"
              >
                Logout
              </button>
            </>
          ) : (
            <Link
              to="/auth"
              data-testid="login-link"
              className="bh-eyebrow px-3 py-2 border-2 border-black bg-black text-white"
            >
              Login
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
