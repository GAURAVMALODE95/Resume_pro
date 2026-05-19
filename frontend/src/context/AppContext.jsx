import { createContext, useContext, useState, useCallback } from "react";

const AppContext = createContext(null);

export const AppProvider = ({ children }) => {
  const [user, setUser] = useState(null); // { email }
  const [resume, setResume] = useState(null); // { name, size }
  const [freeUsed, setFreeUsed] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [resumeHistory, setResumeHistory] = useState([]);

  const login = useCallback((email) => setUser({ email }), []);
  const logout = useCallback(() => {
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
