
import { useLayoutEffect, useState } from "react";
import { Link } from "react-router-dom";
import useLogin from "../hooks/useLogin";
import "./Login.css";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { error, loading, login } = useLogin();

  useLayoutEffect(() => {
    document.body.classList.add("admin-login-body");
    return () => document.body.classList.remove("admin-login-body");
  }, []);

  async function handleLogin(e) {
    e.preventDefault();
    await login(email, password);
  }

  return (
    <section className="login-page">
      <div className="login-shell">
        <aside className="login-brand-panel">
          <Link className="login-brand" to="/" aria-label="WebDev Club home">
            <span className="login-brand-mark" aria-hidden="true">&lt;/&gt;</span>
            <span>WebDev <strong>Club</strong></span>
          </Link>
          <div className="login-brand-copy">
            <span className="login-eyebrow">ADMINISTRATION</span>
            <h1>Your club,<br />all in one place.</h1>
            <p>
              Sign in to keep member profiles, gallery photos, and community
              messages organized.
            </p>
          </div>
          <div className="login-brand-footer">
            <span className="login-brand-code" aria-hidden="true">&lt;/&gt;</span>
            <span>WebDev Club <i /> Admin Portal</span>
          </div>
        </aside>

        <div className="login-form-panel">
          <form className="login-form" onSubmit={handleLogin}>
            <div className="login-form-heading">
              <span className="login-eyebrow">WEBDEV CLUB ADMIN</span>
              <h2>Welcome back</h2>
              <p>Enter your administrator credentials to continue.</p>
            </div>

            <label htmlFor="admin-email">Email address</label>
            <input
              id="admin-email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
              required
            />

            <label htmlFor="admin-password">Password</label>
            <div className="login-password-field">
              <input
                id="admin-password"
                type={showPassword ? "text" : "password"}
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="login-password-toggle"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                aria-pressed={showPassword}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>

            {error && <p className="login-error" role="alert">{error}</p>}

            <button className="login-submit" type="submit" disabled={loading}>
              {loading ? (
                <>
                  <span className="login-submit-spinner" aria-hidden="true" />
                  Signing in...
                </>
              ) : (
                <>Sign in <span aria-hidden="true">→</span></>
              )}
            </button>
            <p className="login-secure-note">
              <span aria-hidden="true">◆</span> Secure administrator access
            </p>
          </form>
          <Link className="login-back-link" to="/">← Back to website</Link>
        </div>
      </div>
    </section>
  );
}

export default Login;
