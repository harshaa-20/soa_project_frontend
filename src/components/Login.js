import React, { useState, useContext, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../auth/AuthContext';

export default function Login() {
  const { login, signup, isAuthenticated } = useContext(AuthContext);
  const navigate = useNavigate();

  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [role, setRole] = useState('USER');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(username.trim(), password);
        navigate('/', { replace: true });
      } else {
        await signup({
          username: username.trim(),
          email: email.trim(),
          password,
          role,
        });
        setSuccess('Account created successfully! You can now sign in.');
        setMode('login');
        setPassword('');
      }
    } catch (err) {
      const msg =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        'Authentication failed. Please verify your credentials.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const fillDemoCredentials = (u, p) => {
    setUsername(u);
    setPassword(p);
    setError('');
  };

  return (
    <div className="fynora-auth-root">
      {/* ================= LEFT SIDE: FYNORA BRANDING ================= */}
      <div className="fynora-auth-brand-side">
        {/* Subtle Ambient Decorative Circles */}
        <div className="auth-glow glow-1" />
        <div className="auth-glow glow-2" />

        <div className="brand-side-content">
          {/* Top Brand Header */}
          <div className="brand-logo-row">
            <div className="fynora-brand-mark">
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                <rect width="28" height="28" rx="8" fill="url(#logoGrad)" />
                <path
                  d="M8 7H20V10.5H11.5V13H18.5V16.5H11.5V21H8V7Z"
                  fill="#FFFFFF"
                />
                <defs>
                  <linearGradient id="logoGrad" x1="0" y1="0" x2="28" y2="28" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#38BDF8" />
                    <stop offset="1" stopColor="#2563EB" />
                  </linearGradient>
                </defs>
              </svg>
            </div>
            <span className="brand-name">Fynora</span>
            <span className="brand-badge-pill">Enterprise Ledger</span>
          </div>

          {/* Core Value Proposition */}
          <div className="brand-headline-block">
            <div className="brand-tagline-badge">
              <span className="pulse-dot" />
              <span>Personal Finance &amp; Budget Analytics</span>
            </div>
            <h1 className="brand-headline">
              Take control of your <span className="highlight-text">finances.</span>
            </h1>
            <p className="brand-subtext">
              Track expenses, manage budgets, and gain complete visibility into your financial activity with automated multi-service intelligence.
            </p>
          </div>

          {/* Interactive Financial Dashboard Preview Card */}
          <div className="dashboard-mockup-card">
            {/* Mockup Header */}
            <div className="mockup-header">
              <div>
                <span className="mockup-label">Monthly Cashflow</span>
                <div className="mockup-balance">₹1,84,320.00</div>
              </div>
              <span className="mockup-trend-pill">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
                  <polyline points="17 6 23 6 23 12" />
                </svg>
                +18.4%
              </span>
            </div>

            {/* Mockup Mini Chart */}
            <div className="mockup-chart">
              {[45, 60, 52, 78, 65, 88, 70, 92, 85, 96, 75, 100].map((h, i) => (
                <div key={i} className="mockup-bar-col">
                  <div
                    className="mockup-bar"
                    style={{
                      height: `${h}%`,
                      background: i === 11 ? '#38bdf8' : 'rgba(56, 189, 248, 0.25)',
                    }}
                  />
                </div>
              ))}
            </div>

            {/* Floating Stat Widget 1 */}
            <div className="floating-stat-card stat-card-left">
              <div className="stat-icon-box icon-safe">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </div>
              <div>
                <div className="floating-stat-label">Safe to Spend</div>
                <div className="floating-stat-val">₹42,500.00</div>
              </div>
            </div>

            {/* Floating Stat Widget 2 */}
            <div className="floating-stat-card stat-card-right">
              <div className="stat-icon-box icon-budget">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" strokeWidth="2.5">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
              <div>
                <div className="floating-stat-label">Budget Health</div>
                <div className="floating-stat-val">92% On Track</div>
              </div>
            </div>
          </div>

          {/* Trust Badges Footer */}
          <div className="brand-trust-footer">
            <div className="trust-item">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" strokeWidth="2.5">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              <span>256-bit JWT Authentication</span>
            </div>
            <div className="trust-item">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" strokeWidth="2.5">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              <span>Automated Gateway Routing</span>
            </div>
            <div className="trust-item">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" strokeWidth="2.5">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              <span>Microservice Architecture</span>
            </div>
          </div>
        </div>
      </div>

      {/* ================= RIGHT SIDE: LOGIN FORM ================= */}
      <div className="fynora-auth-form-side">
        <div className="form-inner-container">
          {/* Top Switcher */}
          <div className="top-mode-switch">
            {mode === 'login' ? (
              <span>
                Don't have an account?{' '}
                <button
                  type="button"
                  className="switch-link-btn"
                  onClick={() => {
                    setMode('signup');
                    setError('');
                    setSuccess('');
                  }}
                >
                  Create account
                </button>
              </span>
            ) : (
              <span>
                Already have an account?{' '}
                <button
                  type="button"
                  className="switch-link-btn"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setSuccess('');
                  }}
                >
                  Sign in
                </button>
              </span>
            )}
          </div>

          {/* Form Header */}
          <div className="form-header-block">
            <h2 className="form-main-heading">
              {mode === 'login' ? 'Welcome back' : 'Create your account'}
            </h2>
            <p className="form-sub-heading">
              {mode === 'login'
                ? 'Sign in to continue to your Fynora workspace.'
                : 'Get started with personal expense tracking and budget analytics.'}
            </p>
          </div>

          {/* Error & Success Feedback Alerts */}
          {error && (
            <div className="auth-alert alert-danger-fintech">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="auth-alert alert-success-fintech">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
              <span>{success}</span>
            </div>
          )}

          {/* Form Inputs */}
          <form onSubmit={handleSubmit} className="fintech-form">
            {/* Username Input */}
            <div className="fintech-field">
              <label htmlFor="username">Username</label>
              <div className="input-with-icon">
                <svg className="field-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                <input
                  id="username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. harshavardhan or admin"
                  autoComplete="username"
                  required
                />
              </div>
            </div>

            {/* Email Input (Signup Mode Only) */}
            {mode === 'signup' && (
              <div className="fintech-field">
                <label htmlFor="email">Email address</label>
                <div className="input-with-icon">
                  <svg className="field-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2">
                    <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                    <polyline points="22,6 12,13 2,6" />
                  </svg>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    autoComplete="email"
                    required
                  />
                </div>
              </div>
            )}

            {/* Password Input with Show/Hide Toggle */}
            <div className="fintech-field">
              <div className="label-with-action">
                <label htmlFor="password">Password</label>
              </div>
              <div className="input-with-icon">
                <svg className="field-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2">
                  <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  tabIndex="-1"
                >
                  {showPassword ? (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2">
                      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                      <line x1="1" y1="1" x2="23" y2="23" />
                    </svg>
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
            </div>

            {/* Role Selector (Signup Mode Only) */}
            {mode === 'signup' && (
              <div className="fintech-field">
                <label htmlFor="role">Account Role</label>
                <select
                  id="role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="fintech-select"
                >
                  <option value="USER">USER (Personal Account)</option>
                  <option value="ADMIN">ADMIN (Workspace Management)</option>
                </select>
              </div>
            )}

            {/* Remember Me Checkbox */}
            {mode === 'login' && (
              <div className="form-remember-row">
                <label className="checkbox-container">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                  />
                  <span className="checkmark" />
                  <span className="checkbox-label-text">Remember this device for 30 days</span>
                </label>
              </div>
            )}

            {/* Submit Action Button */}
            <button
              type="submit"
              className="fintech-submit-btn"
              disabled={loading}
            >
              {loading ? (
                <span className="btn-spinner-content">
                  <svg className="spinner-icon" width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="rgba(255,255,255,0.3)" strokeWidth="3" />
                    <path d="M12 2a10 10 0 0 1 10 10" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                  <span>Authenticating...</span>
                </span>
              ) : (
                <span>
                  {mode === 'login' ? 'Sign in to Fynora' : 'Create Fynora Account'} &rarr;
                </span>
              )}
            </button>
          </form>

          {/* Quick Demo Helper Section for Hackathon Reviewers */}
          <div className="demo-credentials-card">
            <div className="demo-header">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0284c7" strokeWidth="2.5">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
              <span>Quick Demo Access:</span>
            </div>
            <div className="demo-pills-row">
              <button
                type="button"
                className="demo-pill"
                onClick={() => fillDemoCredentials('fynoratest', 'password123')}
              >
                Demo User (fynoratest)
              </button>
              <button
                type="button"
                className="demo-pill"
                onClick={() => fillDemoCredentials('harsha_test', 'password123')}
              >
                Admin (harsha_test)
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
