import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/axios";

export default function Signup() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: "",
    email: "",
    mobile: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const res = await api.post("/auth/signup", {
        name: form.name,
        email: form.email,
        mobile: form.mobile,
        password: form.password,
      });

      setSuccess(
        res.data.message ||
          "Account created! Please check your email to verify."
      );
      setTimeout(() => navigate("/login"), 3000);
    } catch (err) {
      const status = err.response?.status;
      const data = err.response?.data;

      if (status === 409) {
        setError("This email is already registered. Please login.");
      } else if (status === 422) {
        const detail = data?.detail;
        if (Array.isArray(detail)) {
          setError(detail.map((d) => d.msg).join(", "));
        } else {
          setError("Invalid data. Please check all fields.");
        }
      } else {
        setError(data?.message || "Signup failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h2 style={styles.title}>Create Account</h2>
        <p style={styles.sub}>Join Resume Pro today</p>

        {error && <div style={styles.error}>⚠️ {error}</div>}
        {success && <div style={styles.success}>✅ {success}</div>}

        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.inputWrap}>
            <label style={styles.label}>Full Name</label>
            <input
              style={styles.input}
              name="name"
              type="text"
              placeholder="Gayatri Satbhai"
              value={form.name}
              onChange={handleChange}
              required
            />
          </div>

          <div style={styles.inputWrap}>
            <label style={styles.label}>Email</label>
            <input
              style={styles.input}
              name="email"
              type="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={handleChange}
              required
            />
          </div>

          <div style={styles.inputWrap}>
            <label style={styles.label}>Mobile Number</label>
            <input
              style={styles.input}
              name="mobile"
              type="tel"
              placeholder="9876543210"
              value={form.mobile}
              onChange={handleChange}
              required
            />
          </div>

          <div style={styles.inputWrap}>
            <label style={styles.label}>Password</label>
            <input
              style={styles.input}
              name="password"
              type="password"
              placeholder="Min 6 characters"
              value={form.password}
              onChange={handleChange}
              required
            />
          </div>

          <button
            style={{ ...styles.btn, opacity: loading ? 0.7 : 1 }}
            type="submit"
            disabled={loading}
          >
            {loading ? "Creating Account..." : "Sign Up"}
          </button>
        </form>

        <p style={styles.link}>
          Already have an account?{" "}
          <Link to="/login" style={styles.linkAnchor}>
            Login
          </Link>
        </p>
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: "90vh", display: "flex", alignItems: "center",
    justifyContent: "center", background: "#f0f4ff",
  },
  card: {
    background: "#fff", padding: "2.5rem", borderRadius: "12px",
    boxShadow: "0 4px 24px rgba(0,0,0,0.1)", width: "100%", maxWidth: "420px",
  },
  title: { margin: 0, fontSize: "1.8rem", color: "#1a1a2e" },
  sub: { color: "#888", marginBottom: "1.5rem", marginTop: "0.3rem" },
  form: { display: "flex", flexDirection: "column", gap: "1rem" },
  inputWrap: { display: "flex", flexDirection: "column", gap: "0.4rem" },
  label: { fontSize: "0.85rem", fontWeight: "600", color: "#444" },
  input: {
    padding: "0.75rem 1rem", borderRadius: "8px",
    border: "1px solid #ddd", fontSize: "1rem", outline: "none",
  },
  btn: {
    padding: "0.85rem", background: "#4f46e5", color: "#fff",
    border: "none", borderRadius: "8px", fontSize: "1rem",
    cursor: "pointer", fontWeight: "600", marginTop: "0.5rem",
  },
  error: {
    background: "#fee2e2", color: "#b91c1c", padding: "0.75rem",
    borderRadius: "8px", marginBottom: "0.5rem", fontSize: "0.9rem",
  },
  success: {
    background: "#dcfce7", color: "#166534", padding: "0.75rem",
    borderRadius: "8px", marginBottom: "0.5rem", fontSize: "0.9rem",
  },
  link: { textAlign: "center", marginTop: "1.2rem", color: "#666", fontSize: "0.9rem" },
  linkAnchor: { color: "#4f46e5", fontWeight: "600", textDecoration: "none" },
};