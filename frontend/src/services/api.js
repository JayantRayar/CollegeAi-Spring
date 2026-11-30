import axios from "axios";

export const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";
export const VOICE_API_BASE_URL = import.meta.env.VITE_VOICE_API_URL || "http://127.0.0.1:8001";

const DEFAULT_TIMEOUT_MS = 30000;
const WAKEUP_THRESHOLD_MS = 3500;

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: DEFAULT_TIMEOUT_MS,
  headers: {
    "Content-Type": "application/json",
  },
});

// Backend wake-up / cold-start status pub-sub
let activeSlowRequests = 0;
const wakeListeners = new Set();

function notifyWakeListeners(isWaking) {
  wakeListeners.forEach((cb) => {
    try {
      cb(isWaking);
    } catch {
      // ignore listener errors
    }
  });
}

export function subscribeBackendStatus(listener) {
  wakeListeners.add(listener);
  listener(activeSlowRequests > 0);
  return () => wakeListeners.delete(listener);
}

export function isTransientColdStartError(error) {
  if (!error) return false;
  if (error.code === "ECONNABORTED" || error.code === "ERR_NETWORK" || !error.response) {
    return true;
  }
  const status = error.response?.status;
  return status === 502 || status === 503 || status === 504;
}

export function getApiErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  if (!error) return fallback;
  if (error.code === "ECONNABORTED") {
    return "Request timed out while the server was waking up. Please try again in a few seconds.";
  }
  if (!error.response) {
    return "Unable to reach the server. It may be waking up from inactivity—please try again shortly.";
  }
  const status = error.response.status;
  const serverMsg = error.response.data?.message;
  if (status === 401) {
    return serverMsg || "Your session has expired. Please sign in again.";
  }
  if (status === 403) {
    return serverMsg || "You do not have permission to perform this action.";
  }
  if (status === 404) {
    return serverMsg || "The requested resource was not found.";
  }
  if (status === 429) {
    return serverMsg || "Too many requests. Please wait a moment before trying again.";
  }
  if (status === 502 || status === 503 || status === 504) {
    return "The backend server is waking up after inactivity. Please wait a moment and try again.";
  }
  return serverMsg || fallback;
}

let wakeUpPromise = null;
export async function wakeUpBackend() {
  if (wakeUpPromise) return wakeUpPromise;
  wakeUpPromise = axios
    .get(`${API_BASE_URL}/api/health`, { timeout: 65000 })
    .catch(() => null)
    .finally(() => {
      wakeUpPromise = null;
    });
  return wakeUpPromise;
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  // Track slow requests (>3.5s) to surface backend wake-up feedback
  config._wakeTimer = setTimeout(() => {
    activeSlowRequests += 1;
    notifyWakeListeners(true);
  }, WAKEUP_THRESHOLD_MS);
  return config;
});

function clearWakeTimer(config) {
  if (config?._wakeTimer) {
    clearTimeout(config._wakeTimer);
    if (activeSlowRequests > 0) {
      activeSlowRequests = Math.max(0, activeSlowRequests - 1);
      if (activeSlowRequests === 0) {
        notifyWakeListeners(false);
      }
    }
    config._wakeTimer = null;
  }
}

// Single-flight refresh promise and deduplication queue
let isRefreshing = false;
let refreshPromise = null;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

/**
 * Proactively refreshes the JWT access token using the httpOnly refresh cookie.
 */
export async function refreshAuthToken() {
  if (refreshPromise) return refreshPromise;
  refreshPromise = axios
    .post(
      `${API_BASE_URL}/api/auth/refresh`,
      {},
      { withCredentials: true, timeout: DEFAULT_TIMEOUT_MS }
    )
    .then((refreshResponse) => {
      const newToken = refreshResponse.data?.token;
      if (newToken) {
        localStorage.setItem("token", newToken);
        api.defaults.headers.common["Authorization"] = `Bearer ${newToken}`;
        return newToken;
      }
      throw new Error("No token returned from refresh");
    })
    .finally(() => {
      refreshPromise = null;
    });
  return refreshPromise;
}

/**
 * Retrieves a valid auth token, proactively refreshing if it's expired or near expiry (<30s).
 */
export async function getAuthToken() {
  const token = localStorage.getItem("token");
  if (!token) return null;
  try {
    const parts = token.split(".");
    if (parts.length === 3) {
      const payload = JSON.parse(atob(parts[1]));
      if (payload.exp && payload.exp * 1000 - Date.now() < 30000) {
        return await refreshAuthToken();
      }
    }
  } catch {
    // If decoding fails, return existing token
  }
  return token;
}

api.interceptors.response.use(
  (response) => {
    clearWakeTimer(response.config);
    return response;
  },
  async (error) => {
    const originalRequest = error.config;
    clearWakeTimer(originalRequest);

    // Retry once on transient cold-start error for idempotent GET requests
    if (
      originalRequest &&
      originalRequest.method?.toLowerCase() === "get" &&
      !originalRequest._coldStartRetry &&
      isTransientColdStartError(error)
    ) {
      originalRequest._coldStartRetry = true;
      activeSlowRequests += 1;
      notifyWakeListeners(true);
      try {
        await wakeUpBackend();
        return await api(originalRequest);
      } finally {
        activeSlowRequests = Math.max(0, activeSlowRequests - 1);
        if (activeSlowRequests === 0) {
          notifyWakeListeners(false);
        }
      }
    }

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes("/api/auth/login") &&
      !originalRequest.url?.includes("/api/auth/register") &&
      !originalRequest.url?.includes("/api/auth/refresh")
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const newToken = await refreshAuthToken();
        originalRequest.headers.Authorization = `Bearer ${newToken}`;
        processQueue(null, newToken);
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        // Only clear session if refresh explicitly failed with 401/403 (not transient cold-start)
        if (!isTransientColdStartError(refreshError)) {
          localStorage.removeItem("token");
          localStorage.removeItem("user");
          if (
            typeof window !== "undefined" &&
            window.location.pathname !== "/login" &&
            window.location.pathname !== "/register" &&
            !window.location.pathname.startsWith("/oauth")
          ) {
            window.location.href = "/login";
          }
        }
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export default api;
