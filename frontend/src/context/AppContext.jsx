import { createContext, useContext, useState, useCallback, useEffect } from "react";

const AppContext = createContext(null);

const AUTH_KEYS = ["token", "refresh_token", "uid", "email"];

function loadUserFromStorage() {
  const token = localStorage.getItem("token");
  const email = localStorage.getItem("email");
  const uid = localStorage.getItem("uid");
  if (!token || !email) return null;
  return { email, uid, token };
}

export const AppProvider = ({ children }) => {
  const [user, setUser] = useState(() => loadUserFromStorage());
  const [resume, setResume] = useState(null);
  const [freeUsed, setFreeUsed] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [resumeHistory, setResumeHistory] = useState([]);

  useEffect(() => {
    const onStorage = () => setUser(loadUserFromStorage());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const login = useCallback((auth) => {
    const { email, uid, id_token, refresh_token } = auth;
    localStorage.setItem("token", id_token);
    if (refresh_token) localStorage.setItem("refresh_token", refresh_token);
    if (uid) localStorage.setItem("uid", uid);
    localStorage.setItem("email", email);
    setUser({ email, uid, token: id_token });
  }, []);

  const logout = useCallback(() => {
    AUTH_KEYS.forEach((k) => localStorage.removeItem(k));
    setUser(null);
    setResume(null);
    setFreeUsed(false);
    setResumeHistory([]);
  }, []);

  const addHistory = useCallback((entry) => {
    setResumeHistory((prev) => [entry, ...prev]);
  }, []);

  return (
    <AppContext.Provider
      value={{
        user,
        login,
        logout,
        resume,
        setResume,
        freeUsed,
        setFreeUsed,
        paywallOpen,
        setPaywallOpen,
        resumeHistory,
        addHistory,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
};
