import React, { createContext, useContext, useState, useEffect } from "react";
import api, {
  refreshAuthToken,
  isTransientColdStartError,
  subscribeBackendStatus,
} from "../services/api";
import { useChatStore } from "./chatStore";

const AuthContext = createContext(null);

function isTokenFresh(token) {
  if (!token) return false;
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return false;
    const payload = JSON.parse(atob(parts[1]));
    return Boolean(payload.exp && payload.exp * 1000 - Date.now() > 10000);
  } catch {
    return false;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem("user");
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  // If we already have a cached user and a fresh JWT, don't block the UI on startup
  const [loading, setLoading] = useState(() => {
    const token = localStorage.getItem("token");
    const storedUser = localStorage.getItem("user");
    return !(storedUser && isTokenFresh(token));
  });
  const [backendWaking, setBackendWaking] = useState(false);

  useEffect(() => {
    return subscribeBackendStatus(setBackendWaking);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const initAuth = async () => {
      const token = localStorage.getItem("token");
      const storedUser = localStorage.getItem("user");

      if (!token && !storedUser) {
        if (!cancelled) setLoading(false);
        return;
      }

      try {
        // If token is missing or near expiry, try silent cookie refresh first
        if (!isTokenFresh(token)) {
          try {
            await refreshAuthToken();
          } catch (refreshErr) {
            if (!isTransientColdStartError(refreshErr)) {
              localStorage.removeItem("token");
              localStorage.removeItem("user");
              if (!cancelled) {
                setUser(null);
                setLoading(false);
              }
              return;
            }
          }
        }

        const res = await api.get("/api/user/profile");
        if (res?.data && !cancelled) {
          setUser(res.data);
          localStorage.setItem("user", JSON.stringify(res.data));
        }
      } catch (err) {
        // Preserve cached session on transient cold-start/network errors;
        // only clear on explicit 401/403 authentication failure.
        const status = err?.response?.status;
        if (status === 401 || status === 403) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          if (!cancelled) setUser(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    initAuth();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = async (email, password) => {
    const res = await api.post("/api/auth/login", { email, password });
    const { token, user: userData } = res.data;
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(userData));
    useChatStore.getState().resetChatState();
    setUser(userData);
    return userData;
  };

  const register = async (name, email, password) => {
    const res = await api.post("/api/auth/register", { name, email, password });
    return res.data;
  };

  const logout = async () => {
    try {
      await api.post("/api/auth/logout");
    } catch {
      // Ignore logout network errors
    }
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    useChatStore.getState().resetChatState();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, setUser, login, register, logout, loading, backendWaking }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
