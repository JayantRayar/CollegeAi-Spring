import React, { Suspense, lazy } from "react";
import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext.jsx";
import LandingPage from "./pages/LandingPage.jsx";
import { LoginPage, RegisterPage } from "./pages/AuthPages.jsx";

const DashboardPage = lazy(() => import("./pages/DashboardPage.jsx"));
const ChatPage = lazy(() => import("./pages/ChatPage.jsx"));
const VoiceAssistantPage = lazy(() => import("./pages/VoiceAssistantPage.jsx"));
const CampusMapPage = lazy(() => import("./pages/CampusMapPage.jsx"));
const CollegeInfoPage = lazy(() => import("./pages/CollegeInfoPage.jsx"));
const AdminPage = lazy(() => import("./pages/AdminPage.jsx"));
const ProfilePage = lazy(() => import("./pages/ProfilePage.jsx"));
const OAuthSuccess = lazy(() => import("./pages/OAuthSuccess.jsx"));

function ProtectedRoute({ children, roleRequired }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return null;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (roleRequired && user.role !== roleRequired) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/oauth-success" element={<OAuthSuccess />} />

          {/* Protected Student Routes */}
          <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
          <Route path="/chat" element={<ProtectedRoute><ChatPage /></ProtectedRoute>} />
          <Route path="/voice-assistant" element={<ProtectedRoute><VoiceAssistantPage /></ProtectedRoute>} />
          <Route path="/campus-map" element={<ProtectedRoute><CampusMapPage /></ProtectedRoute>} />
          <Route path="/college-info" element={<ProtectedRoute><CollegeInfoPage /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />

          {/* Protected Admin Routes */}
          <Route path="/admin" element={<ProtectedRoute roleRequired="ADMIN"><AdminPage /></ProtectedRoute>} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AuthProvider>
  );
}
