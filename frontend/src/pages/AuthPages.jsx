import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Eye, EyeOff,
  GraduationCap, LockKeyhole, Mail, Phone, ShieldCheck, Sparkles, UserRound, Loader2
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { API_BASE_URL } from "../services/api";

function AuthBrand() {
  return (
    <Link to="/" className="auth-brand" aria-label="CollegeAI home">
      <span className="brand-mark"><GraduationCap size={21} strokeWidth={2.2} /></span>
      <span>College<span className="brand-ai">AI</span></span>
    </Link>
  );
}

function AuthAside({ register = false }) {
  return (
    <aside className="auth-aside">
      <div className="auth-aside-top"><AuthBrand /><span className="auth-secure"><ShieldCheck size={14}/> Secure account access</span></div>
      <div className="auth-aside-content">
        <span className="auth-kicker"><Sparkles size={14}/> BMSCE PERSONAL AI ASSISTANT</span>
        <h2>{register ? "Your college journey starts here." : "Welcome back to your college hub."}</h2>
        <p>{register ? "Create your account and get clear, grounded answers about admissions, academics, hostels and campus life at BMSCE." : "Get the information you need, discover your campus and make your next step a little easier."}</p>
        <div className="auth-aside-visual">
          <div className="auth-orbit orbit-one"/><div className="auth-orbit orbit-two"/>
          <div className="auth-illustration-icon"><GraduationCap size={54} strokeWidth={1.5}/></div>
          <div className="auth-float-card float-card-one"><span className="float-icon"><BookOpen size={16}/></span><span><b>PDF-Grounded</b><small>College documents verified</small></span></div>
          <div className="auth-float-card float-card-two"><span className="float-dot"/><span><b>Always here to help</b><small>Text & browser voice</small></span></div>
        </div>
      </div>
      <div className="auth-aside-footer"><span>BMS College of Engineering</span><span>Learn. Explore. Belong.</span></div>
    </aside>
  );
}

function Field({ label, icon: Icon, type = "text", value, onChange, placeholder, autoComplete, right, error }) {
  return (
    <label className="auth-field-wrap">
      <span className="auth-field-label">{label}</span>
      <span className={`auth-input-shell ${error ? "has-error" : ""}`}>
        {Icon && <Icon size={17} className="auth-input-icon"/>}
        <input type={type} value={value} onChange={onChange} placeholder={placeholder} autoComplete={autoComplete} />
        {right}
      </span>
      {error && <small className="auth-error">{error}</small>}
    </label>
  );
}

function SocialButton() {
  const handleGoogle = () => {
    window.location.href = `${API_BASE_URL}/oauth2/authorization/google`;
  };
  return <button type="button" className="google-button" onClick={handleGoogle}><span className="google-g">G</span> Continue with Google</button>;
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (event) => {
    event.preventDefault();
    setError("");
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      return setError("Please enter your email address.");
    }
    if (!/^\S+@\S+\.\S+$/.test(trimmedEmail)) {
      return setError("Enter a valid email address.");
    }
    if (!password) {
      return setError("Please enter your password.");
    }
    if (password.length < 6) {
      return setError("Password must be at least 6 characters.");
    }
    try {
      setLoading(true);
      const userData = await login(trimmedEmail, password);
      const destination = location.state?.from?.pathname || (userData?.role === "ADMIN" ? "/admin" : "/dashboard");
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || "Invalid email or password. Please verify your credentials and try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-layout">
      <AuthAside />
      <section className="auth-main">
        <div className="auth-mobile-brand"><AuthBrand /></div>
        <div className="auth-form-card">
          <Link to="/" className="auth-back"><ArrowLeft size={15}/> Back to home</Link>
          <div className="auth-heading">
            <span className="auth-heading-icon"><LockKeyhole size={19}/></span>
            <span className="auth-kicker">YOUR PERSONAL COLLEGE SPACE</span>
            <h1>Welcome back</h1>
            <p>Sign in with your registered account to continue.</p>
          </div>

          <form onSubmit={handleLogin} className="auth-form" noValidate>
            <Field
              label="Email address"
              icon={Mail}
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@bmsce.ac.in"
              autoComplete="email"
            />
            <Field
              label="Password"
              icon={LockKeyhole}
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter your password"
              autoComplete="current-password"
              right={
                <button
                  type="button"
                  className="auth-toggle-pass"
                  onClick={() => setShowPassword(v => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16}/> : <Eye size={16}/>}
                </button>
              }
            />

            {error && <div className="auth-error-banner">{error}</div>}

            <button type="submit" className="auth-submit-btn" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Signing in...
                </>
              ) : (
                <>
                  Sign in <ArrowRight size={16}/>
                </>
              )}
            </button>
          </form>

          <div className="auth-divider"><span>OR</span></div>
          <SocialButton />

          <p className="auth-switch">
            Don't have an account? <Link to="/register">Create an account</Link>
          </p>
        </div>
      </section>
    </main>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const { register, login } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleRegister = async (event) => {
    event.preventDefault();
    setError("");
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (!trimmedName) return setError("Please enter your full name.");
    if (!trimmedEmail || !/^\S+@\S+\.\S+$/.test(trimmedEmail)) return setError("Enter a valid email address.");
    if (password.length < 6) return setError("Password must be at least 6 characters.");

    try {
      setLoading(true);
      await register(trimmedName, trimmedEmail, password);
      await login(trimmedEmail, password);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || "Registration failed. This email may already be in use.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-layout">
      <AuthAside register />
      <section className="auth-main">
        <div className="auth-mobile-brand"><AuthBrand /></div>
        <div className="auth-form-card">
          <Link to="/" className="auth-back"><ArrowLeft size={15}/> Back to home</Link>
          <div className="auth-heading">
            <span className="auth-heading-icon"><UserRound size={19}/></span>
            <span className="auth-kicker">JOIN BMSCE COLLEGE AI</span>
            <h1>Create your account</h1>
            <p>Get instant access to college intelligence and personalized campus assistance.</p>
          </div>

          <form onSubmit={handleRegister} className="auth-form" noValidate>
            <Field
              label="Full Name"
              icon={UserRound}
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="e.g. Amith Kumar"
              autoComplete="name"
            />
            <Field
              label="Email address"
              icon={Mail}
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@bmsce.ac.in"
              autoComplete="email"
            />
            <Field
              label="Password"
              icon={LockKeyhole}
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Choose a strong password (6+ chars)"
              autoComplete="new-password"
              right={
                <button
                  type="button"
                  className="auth-toggle-pass"
                  onClick={() => setShowPassword(v => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={16}/> : <Eye size={16}/>}
                </button>
              }
            />

            {error && <div className="auth-error-banner">{error}</div>}

            <button type="submit" className="auth-submit-btn" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Creating account...
                </>
              ) : (
                <>
                  Create account <ArrowRight size={16}/>
                </>
              )}
            </button>
          </form>

          <div className="auth-divider"><span>OR</span></div>
          <SocialButton />

          <p className="auth-switch">
            Already have an account? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
