import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api, { API_BASE_URL } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { Loader2, AlertCircle } from "lucide-react";

function OAuthSuccess() {
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const [errorMsg, setErrorMsg] = useState("");
  const exchangeStarted = useRef(false);

  useEffect(() => {
    // Prevent double execution in React Strict Mode
    if (exchangeStarted.current) {
      return;
    }
    exchangeStarted.current = true;

    const exchangeCodeForToken = async () => {
      const searchStr = window.location.search || (window.location.hash.includes("?") ? window.location.hash.substring(window.location.hash.indexOf("?")) : "");
      const params = new URLSearchParams(searchStr);
      const code = params.get("code");

      if (!code) {
        console.error("OAuth login failed: authorization code not found in URL.");
        setErrorMsg("Authorization code not found. Redirecting to login...");
        setTimeout(() => navigate("/login", { replace: true }), 2500);
        return;
      }

      try {
        // Exchange code for JWT token and user info using configured API base URL with credentials (for refresh token cookie)
        const response = await api.post(
          "/api/auth/oauth/exchange",
          { code },
          { withCredentials: true }
        );

        const data = response.data;

        if (!data || !data.token) {
          throw new Error("Invalid response format received from authentication server.");
        }

        // Store access token consistently across the application
        localStorage.setItem("token", data.token);
        if (api.defaults?.headers?.common) {
          api.defaults.headers.common["Authorization"] = `Bearer ${data.token}`;
        }

        // Store user payload if present, and update AuthContext immediately
        if (data.user) {
          localStorage.setItem("user", JSON.stringify(data.user));
          setUser(data.user);
        } else {
          // If user details not in response, fetch current profile
          try {
            const profileRes = await api.get("/api/user/profile");
            if (profileRes.data) {
              localStorage.setItem("user", JSON.stringify(profileRes.data));
              setUser(profileRes.data);
            }
          } catch {
            // Profile fetch non-blocking fallback
          }
        }

        // Clean query parameter from browser address history
        window.history.replaceState({}, document.title, window.location.pathname);

        // Role-based or default routing
        const role = data.user?.role;
        if (role === "ADMIN") {
          navigate("/admin", { replace: true });
        } else {
          navigate("/dashboard", { replace: true });
        }
      } catch (error) {
        console.error("OAuth exchange failed:", error);
        setErrorMsg(
          error.response?.data?.message ||
          "Google authentication failed or session expired. Redirecting to login..."
        );
        setTimeout(() => navigate("/login", { replace: true }), 3000);
      }
    };

    exchangeCodeForToken();
  }, [navigate, setUser]);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "100vh",
        background: "#f8fafc",
        color: "#0f172a",
        fontFamily: "'Liberation Sans', Arimo, system-ui, -apple-system, sans-serif",
        padding: "1.5rem",
        textAlign: "center",
      }}
    >
      <div
        style={{
          background: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: "1rem",
          padding: "2.5rem 2rem",
          maxWidth: "420px",
          width: "100%",
          boxShadow: "0 10px 25px -5px rgba(0, 33, 71, 0.08)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "1rem",
        }}
      >
        {errorMsg ? (
          <>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: "50%",
                background: "#fef2f2",
                color: "#dc2626",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <AlertCircle size={28} />
            </div>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 700, margin: 0, color: "#002147", fontFamily: "'Liberation Sans Bold', sans-serif" }}>
              Authentication Failed
            </h2>
            <p style={{ fontSize: "0.875rem", color: "#64748b", margin: 0 }}>
              {errorMsg}
            </p>
          </>
        ) : (
          <>
            <Loader2
              size={36}
              style={{
                animation: "spin 1s linear infinite",
                color: "#002147",
              }}
            />
            <h2 style={{ fontSize: "1.25rem", fontWeight: 700, margin: 0, color: "#002147", fontFamily: "'Liberation Sans Bold', sans-serif" }}>
              Completing Google Login
            </h2>
            <p style={{ fontSize: "0.875rem", color: "#64748b", margin: 0 }}>
              Securing session and redirecting you to your workspace...
            </p>
          </>
        )}
      </div>
      <style>{`
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

export default OAuthSuccess;
