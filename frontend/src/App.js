import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AppProvider, useApp } from "@/context/AppContext";
import AuthPage from "@/pages/AuthPage";
import UploadPage from "@/pages/UploadPage";
import DashboardPage from "@/pages/DashboardPage";
import MyResumesPage from "@/pages/MyResumesPage";
import PaywallModal from "@/components/PaywallModal";
import TickerBar from "@/components/TickerBar";

const RequireAuth = ({ children }) => {
  const { user } = useApp();
  if (!user) return <Navigate to="/auth" replace />;
  return children;
};

function Shell() {
  return (
    <div className="App min-h-screen bg-bauhaus-paper text-bauhaus-black bh-grain">
      <Routes>
        <Route path="/" element={<UploadPage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route
          path="/upload"
          element={
            <RequireAuth>
              <UploadPage />
            </RequireAuth>
          }
        />
        <Route
          path="/dashboard"
          element={
            <RequireAuth>
              <DashboardPage />
            </RequireAuth>
          }
        />
        <Route
          path="/my-resumes"
          element={
            <RequireAuth>
              <MyResumesPage />
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <TickerBar />
      <PaywallModal />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Shell />
      </BrowserRouter>
    </AppProvider>
  );
}
