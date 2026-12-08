import { Link, useNavigate, useLocation } from "react-router-dom";

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const token = localStorage.getItem("token");
  const email = localStorage.getItem("email");

  const handleLogout = () => {
    localStorage.clear();
    navigate("/login");
  };

  return (
    <nav style={styles.nav}>
      <Link to={token ? "/dashboard" : "/"} style={styles.logoText}>
        📄 Resume Pro
      </Link>

      <div style={styles.btnGroup}>
        {token ? (
          <>
            <Link to="/dashboard">
              <button style={{
                ...styles.btnOutline,
                ...(location.pathname === "/dashboard" ? styles.activeOutline : {})
              }}>
                Dashboard
              </button>
            </Link>
            <Link to="/tailor">
              <button style={{
                ...styles.btnOutline,
                ...(location.pathname === "/tailor" ? styles.activeOutline : {})
              }}>
                Tailor
              </button>
            </Link>
            <span style={styles.emailText}>👤 {email}</span>
            <button onClick={handleLogout} style={styles.btnDanger}>
              Logout
            </button>
          </>
        ) : (
          <>
            <Link to="/login">
              <button style={{
                ...styles.btnOutline,
                ...(location.pathname === "/login" ? styles.activeOutline : {})
              }}>Login</button>
            </Link>
            <Link to="/signup">
              <button style={{
                ...styles.btnFill,
                ...(location.pathname === "/signup" ? styles.activeFill : {})
              }}>Sign Up</button>
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}

const styles = {
  nav: {
    display: "flex", alignItems: "center", justifyContent: "space-between",
    padding: "1rem 2rem", background: "#fff",
    boxShadow: "0 2px 12px rgba(0,0,0,0.08)", position: "sticky", top: 0, zIndex: 100,
  },
  logoText: {
    fontSize: "1.4rem", fontWeight: "700", color: "#4f46e5",
    textDecoration: "none", letterSpacing: "-0.5px",
  },
  btnGroup: { display: "flex", gap: "0.75rem", alignItems: "center" },
  emailText: { fontSize: "0.85rem", color: "#555", fontWeight: "500" },
  btnOutline: {
    padding: "0.5rem 1.2rem", borderRadius: "8px",
    border: "2px solid #4f46e5", background: "transparent",
    color: "#4f46e5", fontWeight: "600", cursor: "pointer", fontSize: "0.9rem",
  },
  btnFill: {
    padding: "0.5rem 1.2rem", borderRadius: "8px",
    border: "2px solid #4f46e5", background: "#4f46e5",
    color: "#fff", fontWeight: "600", cursor: "pointer", fontSize: "0.9rem",
  },
  btnDanger: {
    padding: "0.5rem 1.2rem", borderRadius: "8px",
    border: "2px solid #ef4444", background: "transparent",
    color: "#ef4444", fontWeight: "600", cursor: "pointer", fontSize: "0.9rem",
  },
  activeOutline: { background: "#ede9fe" },
  activeFill: { background: "#3730a3", borderColor: "#3730a3" },
};