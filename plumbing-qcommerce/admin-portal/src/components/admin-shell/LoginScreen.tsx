"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Wrench } from "lucide-react";

import { clearStoredToken, getStoredToken, setStoredToken } from "@/services/apiClient";
import { getCurrentAdminAccess, PORTAL_ROLES } from "@/services/rbacService";
import { login } from "@/services/superAdminService";

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function verifyExistingSession() {
      const token = getStoredToken();
      if (!token) {
        setCheckingSession(false);
        return;
      }

      try {
        const access = await getCurrentAdminAccess();
        if (PORTAL_ROLES.includes(access.role as (typeof PORTAL_ROLES)[number])) {
          router.replace(access.role === "OPERATIONS_ADMIN" ? "/operations" : access.role === "FINANCE_ADMIN" ? "/finance" : access.role === "SUPPORT_ADMIN" ? "/support" : access.role === "PLUMBER_MANAGER" ? "/plumber-manager" : access.role === "MARKETING_ADMIN" ? "/marketing" : "/dashboard");
          return;
        }
        clearStoredToken();
      } catch {
        clearStoredToken();
      } finally {
        if (active) {
          setCheckingSession(false);
        }
      }
    }

    void verifyExistingSession();

    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const normalizedEmail = email.trim();
    if (!normalizedEmail || !password) {
      setError("Email and password are required.");
      return;
    }

    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }

    setLoading(true);

    try {
      const response = await login(normalizedEmail, password);
      if (!PORTAL_ROLES.includes(response.role as (typeof PORTAL_ROLES)[number])) {
        clearStoredToken();
        setError("Only admin roles can use this portal.");
        return;
      }

      setStoredToken(response.token);
      router.replace(response.role === "OPERATIONS_ADMIN" ? "/operations" : response.role === "FINANCE_ADMIN" ? "/finance" : response.role === "SUPPORT_ADMIN" ? "/support" : response.role === "PLUMBER_MANAGER" ? "/plumber-manager" : response.role === "MARKETING_ADMIN" ? "/marketing" : "/dashboard");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "Sign in failed");
    } finally {
      setLoading(false);
    }
  }

  if (checkingSession) {
    return (
      <div className="loading-state">
        <div className="loading-card">
          <div className="loading-bar" />
          <div className="loading-copy">Checking portal access</div>
        </div>
      </div>
    );
  }

  return (
    <div className="login-screen">
      <div className="login-panel">
        <div className="login-brand">
          <div className="admin-mark" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Wrench size={22} strokeWidth={2.5} viewBox="0 0 24 24" />
          </div>
          <div>
            <h1 className="login-title">FixKart</h1>
            <p className="login-subtitle">Admin Portal</p>
          </div>
        </div>

        <form className="login-form mt-4" onSubmit={handleSubmit}>
          <div className="field mt-4">
            <label className="field-label" htmlFor="email">Email</label>
            <input id="email" className="field-input" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@fixkart.com" required />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="password">Password</label>
            <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
              <input
                id="password"
                className="field-input"
                style={{ width: "100%", paddingRight: "48px" }}
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Password"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                style={{
                  position: "absolute",
                  right: "2px",
                  width: "44px",
                  height: "44px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: "transparent",
                  border: "none",
                  cursor: "pointer",
                  color: "#64748b",
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {error ? <div className="field-error">{error}</div> : null}

          <button type="submit" className="button button-primary button-block" disabled={loading}>
            {loading ? "Signing in" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
