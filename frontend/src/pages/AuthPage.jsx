import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useApp } from "@/context/AppContext";
import { login as apiLogin, signup as apiSignup, resendVerification } from "@/api/resumeApi";
import { getApiErrorMessage } from "@/api/client";

export default function AuthPage() {
  const { login } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || "/upload";
  const [mode, setMode] = useState("login");
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);

    try {
      if (mode === "signup") {
        if (name.trim().length < 2) {
          setError("Enter your full name (min 2 characters).");
          return;
        }
        if (mobile.trim().length < 7) {
          setError("Enter a valid mobile number.");
          return;
        }
        if (password.length < 6) {
          setError("Password must be at least 6 characters.");
          return;
        }
        const data = await apiSignup({
          name: name.trim(),
          email: email.trim(),
          mobile: mobile.trim(),
          password,
        });
        setInfo(
          data.message ||
            "Account created. Check your email to verify, then log in."
        );
        setMode("login");
        return;
      }

      if (password.length < 6) {
        setError("Password must be at least 6 characters.");
        return;
      }

      const data = await apiLogin({
        email: email.trim(),
        password,
      });

      if (!data.email_verified) {
        setError(
          "Please verify your email before continuing. Check your inbox."
        );
        return;
      }

      login({
        email: data.email,
        uid: data.uid,
        id_token: data.id_token,
        refresh_token: data.refresh_token,
      });
      navigate(redirectTo);
    } catch (err) {
      const status = err?.response?.status;
      const msg = getApiErrorMessage(err);
      if (status === 403 && mode === "login") {
        setError(msg || "Email not verified. Resend the verification email.");
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResend = async () => {
    if (!email.trim() || password.length < 6) {
      setError("Enter email and password to resend verification.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const data = await resendVerification({
        email: email.trim(),
        password,
      });
      setInfo(data.message || "Verification email sent.");
    } catch (err) {
      setError(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      <aside className="relative lg:w-[44%] bg-bauhaus-red border-b-[3px] lg:border-b-0 lg:border-r-[3px] border-black overflow-hidden min-h-[280px] lg:min-h-screen">
        <div className="absolute -top-16 -left-16 w-72 h-72 lg:w-96 lg:h-96 rounded-full bg-bauhaus-yellow border-[3px] border-black" />
        <div className="absolute bottom-12 right-10 w-28 h-28 lg:w-44 lg:h-44 bg-bauhaus-blue border-[3px] border-black rotate-12" />
        <div
          className="absolute bottom-0 left-0 w-0 h-0 hidden lg:block"
          style={{
            borderLeft: "120px solid transparent",
            borderRight: "0",
            borderBottom: "180px solid #000",
          }}
        />
        <div className="absolute top-1/2 left-0 right-0 h-3 bg-white border-y-[3px] border-black -rotate-3" />

        <div className="relative z-10 p-8 lg:p-14 h-full flex flex-col justify-between">
          <div className="bh-eyebrow text-black bg-white inline-block px-3 py-1 border-[2px] border-black w-fit">
            ◼ ResumeForge / v1
          </div>
          <div className="hidden lg:block">
            <p className="bh-eyebrow text-white">
              ── A POSTER FOR YOUR CAREER
            </p>
          </div>
        </div>
      </aside>

      <main className="relative flex-1 flex items-center justify-center p-6 lg:p-14">
        <div className="absolute top-10 right-10 w-6 h-6 bg-black rounded-full hidden lg:block" />
        <div className="absolute top-10 right-20 w-6 h-6 bg-bauhaus-blue border-2 border-black hidden lg:block" />

        <div className="w-full max-w-xl">
          <h1
            data-testid="auth-headline"
            className="text-[44px] sm:text-6xl lg:text-7xl font-bold uppercase leading-[0.92] tracking-tight"
          >
            Your Resume.
            <br />
            <span className="bg-bauhaus-yellow px-2 inline-block border-[3px] border-black">
              Rewritten.
            </span>
            <br />
            Hired.
          </h1>

          <p className="mt-6 text-base sm:text-lg text-bauhaus-ink/80 max-w-md">
            An AI optimizer for the working class. Drop in a job. Get a tailored,
            ATS-ready PDF in under a minute.
          </p>

          <div
            data-testid="auth-toggle"
            className="mt-10 inline-flex border-[3px] border-black shadow-bauhaus bg-white"
          >
            <button
              type="button"
              data-testid="toggle-login"
              onClick={() => {
                setMode("login");
                setError("");
                setInfo("");
              }}
              className={`bh-eyebrow px-6 py-3 ${
                mode === "login" ? "bg-black text-white" : "bg-white text-black"
              }`}
            >
              Login
            </button>
            <button
              type="button"
              data-testid="toggle-signup"
              onClick={() => {
                setMode("signup");
                setError("");
                setInfo("");
              }}
              className={`bh-eyebrow px-6 py-3 border-l-[3px] border-black ${
                mode === "signup" ? "bg-black text-white" : "bg-white text-black"
              }`}
            >
              Signup
            </button>
          </div>

          <form
            data-testid="auth-form"
            onSubmit={handleSubmit}
            className="mt-8 space-y-5"
          >
            {mode === "signup" && (
              <>
                <div>
                  <label className="bh-eyebrow block mb-2">Full name</label>
                  <input
                    data-testid="name-input"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Walter Gropius"
                    className="w-full h-14 px-4 bg-white border-[3px] border-black shadow-bauhaus text-lg focus:outline-none focus:shadow-bauhaus-lg transition-all"
                    required
                  />
                </div>
                <div>
                  <label className="bh-eyebrow block mb-2">Mobile</label>
                  <input
                    data-testid="mobile-input"
                    type="tel"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full h-14 px-4 bg-white border-[3px] border-black shadow-bauhaus text-lg focus:outline-none focus:shadow-bauhaus-lg transition-all"
                    required
                  />
                </div>
              </>
            )}
            <div>
              <label className="bh-eyebrow block mb-2">Email</label>
              <input
                data-testid="email-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="walter@gropius.de"
                className="w-full h-14 px-4 bg-white border-[3px] border-black shadow-bauhaus text-lg focus:outline-none focus:shadow-bauhaus-lg transition-all"
                required
              />
            </div>
            <div>
              <label className="bh-eyebrow block mb-2">Password</label>
              <input
                data-testid="password-input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-14 px-4 bg-white border-[3px] border-black shadow-bauhaus text-lg focus:outline-none focus:shadow-bauhaus-lg transition-all"
                required
                minLength={6}
              />
            </div>

            {error && (
              <div className="space-y-2">
                <p
                  data-testid="auth-error"
                  className="bg-bauhaus-red text-white px-3 py-2 border-2 border-black font-semibold"
                >
                  {error}
                </p>
                {mode === "login" && (
                  <button
                    type="button"
                    onClick={handleResend}
                    disabled={busy}
                    className="bh-eyebrow underline decoration-2"
                  >
                    Resend verification email →
                  </button>
                )}
              </div>
            )}

            {info && (
              <p
                data-testid="auth-info"
                className="bg-bauhaus-blue text-white px-3 py-2 border-2 border-black font-semibold"
              >
                {info}
              </p>
            )}

            <button
              data-testid="auth-submit"
              type="submit"
              disabled={busy}
              className="w-full h-16 bg-black text-white text-xl font-bold uppercase tracking-wide border-[3px] border-black shadow-bauhaus-lg hover:shadow-none hover:translate-x-1 hover:translate-y-1 transition-all disabled:opacity-60"
            >
              {busy
                ? "Working…"
                : mode === "login"
                  ? "Login →"
                  : "Create Account →"}
            </button>
          </form>

          <p className="mt-8 bh-eyebrow text-bauhaus-ink/60">
            By continuing you agree to our terms of use.
          </p>
        </div>
      </main>
    </div>
  );
}
