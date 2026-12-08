import { useNavigate } from "react-router-dom";

export default function Home() {
  const navigate = useNavigate();
  const token = localStorage.getItem("token");

  return (
    <div style={styles.container}>
      <h1 style={styles.heading}>Build Your Resume!</h1>
      <p style={styles.sub}>Create professional resumes in minutes.</p>
      {!token && (
        <div style={styles.btnGroup}>
          <button style={styles.btnFill} onClick={() => navigate("/signup")}>Get Started</button>
          <button style={styles.btnOutline} onClick={() => navigate("/login")}>Login</button>
        </div>
      )}
      {token && <p style={styles.welcome}>✅ You are logged in!</p>}
    </div>
  );
}

const styles = {
  container: { minHeight: "80vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#f0f4ff", gap: "1rem" },
  heading: { fontSize: "2.5rem", color: "#1a1a2e", margin: 0 },
  sub: { color: "#666", fontSize: "1.1rem" },
  btnGroup: { display: "flex", gap: "1rem", marginTop: "1rem" },
  btnFill: { padding: "0.75rem 1.8rem", borderRadius: "8px", background: "#4f46e5", color: "#fff", border: "none", fontWeight: "600", fontSize: "1rem", cursor: "pointer" },
  btnOutline: { padding: "0.75rem 1.8rem", borderRadius: "8px", border: "2px solid #4f46e5", background: "transparent", color: "#4f46e5", fontWeight: "600", fontSize: "1rem", cursor: "pointer" },
  welcome: { color: "#166534", background: "#dcfce7", padding: "0.75rem 1.5rem", borderRadius: "8px", fontWeight: "600" },
};