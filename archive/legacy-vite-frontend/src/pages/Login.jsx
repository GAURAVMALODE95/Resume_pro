import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/axios";

export default function Login() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [showResend, setShowResend] = useState(false);   // ← show resend button
  const [resendLoading, setResendLoading] = useState(false);

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setShowResend(false);
    setLoading(true);

    try {
      const res = await api.post("/auth/login", {
        email: form.email,
        password: form.password,
      });

      localStorage.setItem("token", res.data.id_token);
      localStorage.setItem("refresh_token", res.data.refresh_token);
      localStorage.setItem("uid", res.data.uid);
      localStorage.setItem("email", res.data.email);

      setSuccess("Login successful! Redirecting...");
      setTimeout(() => navigate("/"), 1500);

    } catch (err) {
      const status = err.response?.status;
      const data = err.response?.data;

      if (status === 403) {
        setError("Your email is not verified. Please check your inbox or resend.");
        setShowResend(true);   // ← show resend button on 403
      } else if (status === 401) {
        setError("Incorrect email or password.");
      } else if (status === 404) {
        setError("No account found. Please sign up.");
      } else if (status === 422) {
        const detail = data?.detail;
        setError(Array.isArray(detail) ? detail.map((d) => d.msg).join(", ") : "Invalid data.");
      } else {
        setError(data?.message || "Login failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError("");
    setSuccess("");
    setResendLoading(true);

    try {
      const res = await api.post("/auth/resend-verification", {
        email: form.email,
        password: form.password,
      });

      setSuccess(res.data.message || "Verification email sent! Check your inbox.");
      setShowResend(false);

    } catch (err) {
      const status = err.response?.status;
      const data = err.response?.data;

      if (status === 422) {
        const detail = data?.detail;
        setError(Array.isArray(detail) ? detail.map((d) => d.msg).join(", ") : "Invalid data.");
      } else {
        setError(data?.message || "Failed to resend. Please try again.");
      }
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h2 style={styles.title}>Welcome Back</h2>
        <p style={styles.sub}>Login to Resume Pro</p>

        {error && (
          <div style={styles.error}>
            ⚠️ {error}
          </div>
        )}

        {success && (
          <div style={styles.success}>
            ✅ {success}
          </div>
        )}

        <form onSubmit={handleSubmit} style={styles.form}>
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
            <label style={styles.label}>Password</label>
            <input
              style={styles.input}
              name="password"
              type="password"
              placeholder="Enter your password"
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
            {loading ? "Logging in..." : "Login"}
          </button>
        </form>

        {/* ── Resend Verification Block ── */}
        {showResend && (
          <div style={styles.resendBox}>
            <p style={styles.resendText}>
              📧 Didn't get the email?
            </p>
            <button
              style={{ ...styles.resendBtn, opacity: resendLoading ? 0.7 : 1 }}
              onClick={handleResend}
              disabled={resendLoading}
            >
              {resendLoading ? "Sending..." : "Resend Verification Email"}
            </button>
          </div>
        )}

        <p style={styles.link}>
          Don't have an account?{" "}
          <Link to="/signup" style={styles.linkAnchor}>Sign Up</Link>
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
    borderRadius: "8px", marginBottom: "0.75rem", fontSize: "0.9rem",
  },
  success: {
    background: "#dcfce7", color: "#166534", padding: "0.75rem",
    borderRadius: "8px", marginBottom: "0.75rem", fontSize: "0.9rem",
  },
  resendBox: {
    marginTop: "1rem", padding: "1rem", background: "#fffbeb",
    borderRadius: "8px", border: "1px solid #fde68a", textAlign: "center",
  },
  resendText: {
    margin: "0 0 0.75rem", color: "#92400e", fontSize: "0.9rem", fontWeight: "500",
  },
  resendBtn: {
    padding: "0.6rem 1.2rem", background: "#f59e0b", color: "#fff",
    border: "none", borderRadius: "8px", fontSize: "0.9rem",
    cursor: "pointer", fontWeight: "600", width: "100%",
  },
  link: { textAlign: "center", marginTop: "1.2rem", color: "#666", fontSize: "0.9rem" },
  linkAnchor: { color: "#4f46e5", fontWeight: "600", textDecoration: "none" },
};