"use client";

import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { signInWithEmailAndPassword } from "firebase/auth";
import { getFirebaseAuth, isFirebaseConfigured } from "@/lib/firebase";

export default function LoginForm() {
  const router = useRouter();
  const firebaseEnabled = isFirebaseConfigured();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success">("idle");
  const [shake, setShake] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">("light");

  useEffect(() => {
    const saved = window.localStorage.getItem("yft_theme");
    if (saved === "light" || saved === "dark") {
      setTheme(saved);
    }
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    window.localStorage.setItem("yft_theme", next);
  }

  function handleKeyCheck(e: KeyboardEvent<HTMLInputElement>) {
    setCapsLockOn(e.getModifierState("CapsLock"));
  }

  function triggerShake(message: string) {
    setStatus("idle");
    setError(message);
    setShake(false);
    requestAnimationFrame(() => setShake(true));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "loading" || status === "success") return;

    setError("");
    setStatus("loading");

    try {
      let payload: Record<string, string>;

      if (firebaseEnabled) {
        const auth = getFirebaseAuth();
        if (!auth) {
          triggerShake("Firebase Auth is not initialized. Check your .env.local keys.");
          return;
        }
        try {
          const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
          const idToken = await cred.user.getIdToken();
          payload = { idToken };
        } catch (err: unknown) {
          const code =
            err && typeof err === "object" && "code" in err
              ? String((err as { code?: unknown }).code || "")
              : "";
          if (
            code === "auth/invalid-credential" ||
            code === "auth/wrong-password" ||
            code === "auth/user-not-found"
          ) {
            triggerShake("Invalid email or password.");
          } else if (code === "auth/invalid-email") {
            triggerShake("Please enter a valid email address.");
          } else if (code === "auth/too-many-requests") {
            triggerShake("Too many failed attempts. Please wait and try again.");
          } else {
            triggerShake("Firebase login failed. Please check credentials.");
          }
          return;
        }
      } else {
        payload = { password };
      }

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok || !data.ok) {
        triggerShake(data?.message || "Incorrect credentials. Please try again.");
        return;
      }

      setStatus("success");
      setTimeout(() => {
        router.push("/dashboard");
        router.refresh();
      }, 650);
    } catch {
      triggerShake("Network error. Please try again.");
    }
  }

  return (
    <main className={`login-scene theme-${theme}`}>
      {/* Ambient background */}
      <div className="ambient-grid" aria-hidden="true" />
      <div className="ambient-orb orb-1" aria-hidden="true" />
      <div className="ambient-orb orb-2" aria-hidden="true" />
      <div className="ambient-orb orb-3" aria-hidden="true" />

      {/* Minimal theme toggle */}
      <div className="scene-topbar scene-topbar-end">
        <button
          type="button"
          onClick={toggleTheme}
          className="theme-toggle"
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        >
          {theme === "dark" ? (
            <>
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l1.41 1.41" />
              </svg>
              <span>Light</span>
            </>
          ) : (
            <>
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
              <span>Dark</span>
            </>
          )}
        </button>
      </div>

      {/* Split layout */}
      <div className="login-shell">
        {/* Left brand panel */}
        <section className="hero-panel" aria-label="Portal overview">
          <div className="hero-kicker">
            <span className="kicker-dot" />
            <span>Supplier Management Portal</span>
          </div>

          <h2 className="hero-heading">
            Supplier Management,
            <span className="hero-gradient"> Built for Operations.</span>
          </h2>

          <div className="feature-stack">
            <div className="feature-card float-1">
              <div className="feature-icon">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </div>
              <div>
                <div className="feature-title">Vendor Directory</div>
                <div className="feature-sub">Centralized supplier records &amp; contacts</div>
              </div>
            </div>

            <div className="feature-card float-2">
              <div className="feature-icon">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="5" width="20" height="14" rx="2" />
                  <path d="M2 10h20" />
                </svg>
              </div>
              <div>
                <div className="feature-title">Account &amp; Payment Tracking</div>
                <div className="feature-sub">Clear visibility across active balances</div>
              </div>
            </div>

            <div className="feature-card float-3">
              <div className="feature-icon">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
              </div>
              <div>
                <div className="feature-title">Protected Access</div>
                <div className="feature-sub">
                  {firebaseEnabled
                    ? "Secured by Firebase Authentication"
                    : "Restricted to authorized personnel only"}
                </div>
              </div>
            </div>
          </div>

          <div className="hero-footer">
            <span>YFT SYSTEM</span>
          </div>
        </section>

        {/* Right login card */}
        <section className="auth-panel" aria-label="Login">
          <div className={`login-card${shake ? " shake" : ""}${status === "success" ? " success" : ""}`}>
            <div className="card-accent" aria-hidden="true" />

            <div className="logo-ring">
              <img src="/logo.jpg" alt="YFT System Logo" className="login-logo" />
            </div>

            <h1 className="login-title">YFT SYSTEM</h1>
            <p className="login-subtitle">
              {firebaseEnabled
                ? "Sign in with your Firebase account"
                : "Enter access password to continue"}
            </p>

            <form onSubmit={handleSubmit} className="login-form" autoComplete="off">
              {firebaseEnabled && (
                <div className="input-group">
                  <span className="input-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="2" y="4" width="20" height="16" rx="2" />
                      <path d="m22 7-10 5L2 7" />
                    </svg>
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError("");
                    }}
                    className="login-input"
                    placeholder="Enter email address"
                    aria-label="Email"
                    required
                    autoFocus
                    disabled={status !== "idle"}
                  />
                </div>
              )}

              <div className="input-group">
                <span className="input-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="11" width="18" height="11" rx="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                </span>

                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError("");
                  }}
                  onKeyUp={handleKeyCheck}
                  onKeyDown={handleKeyCheck}
                  className="login-input"
                  placeholder="Enter password"
                  aria-label="Password"
                  required
                  autoFocus={!firebaseEnabled}
                  disabled={status !== "idle"}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="password-toggle"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  title={showPassword ? "Hide password" : "Show password"}
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                      <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>

              {capsLockOn && (
                <div className="caps-warning" role="status">
                  Caps Lock is ON
                </div>
              )}

              {error && (
                <div className="login-error" role="alert">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                className={`login-btn${status === "success" ? " is-success" : ""}`}
                disabled={status !== "idle"}
              >
                {status === "loading" && (
                  <>
                    <span className="spinner" aria-hidden="true" />
                    <span>Verifying...</span>
                  </>
                )}
                {status === "success" && (
                  <>
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <path d="m20 6-11 11-5-5" />
                    </svg>
                    <span>Access Granted</span>
                  </>
                )}
                {status === "idle" && (
                  <>
                    <span>Login</span>
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M5 12h14M13 5l7 7-7 7" />
                    </svg>
                  </>
                )}
              </button>
            </form>

            <div className="card-footer">
              <span>{firebaseEnabled ? "Firebase Auth Enabled" : "Authorized Access Only"}</span>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
