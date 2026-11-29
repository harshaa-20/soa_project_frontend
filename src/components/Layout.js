import React, { useContext, useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { AuthContext } from '../auth/AuthContext';
import api from '../api';

export default function Layout() {
  const { user, logout, isAdmin } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const userId = user?.userId || 1;

  const [totalBudget, setTotalBudget] = useState(0);
  const [totalSpent, setTotalSpent] = useState(0);
  const [categories, setCategories] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const fetchSidebarData = async () => {
    try {
      const budgetEndpoint = isAdmin ? '/budgets' : `/budgets/user/${userId}`;
      const [budRes, catRes] = await Promise.allSettled([
        api.get(budgetEndpoint),
        api.get('/categories'),
      ]);

      if (budRes.status === 'fulfilled') {
        const buds = budRes.value.data?.budgets || [];
        const tBudget = buds.reduce((acc, b) => acc + Number(b.budgetAmount || 0), 0);
        const tSpent = buds.reduce((acc, b) => acc + Number(b.spentAmount || 0), 0);
        setTotalBudget(tBudget);
        setTotalSpent(tSpent);
      }

      if (catRes.status === 'fulfilled') {
        setCategories(catRes.value.data?.categories || []);
      }
    } catch {
      // Quiet fallback if sub-services are loading
    }
  };

  useEffect(() => {
    fetchSidebarData();
  }, [location.pathname, isAdmin, userId]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const remaining = totalBudget - totalSpent;
  const utilization = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;

  return (
    <div className="app-shell sidebar-layout">
      {/* MOBILE HEADER BAR */}
      <div className="mobile-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <button
            type="button"
            className="sidebar-toggle-btn"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label="Toggle navigation"
          >
            ☰
          </button>
          <span className="brand-title">Fynora</span>
        </div>
        <span className="user-badge-mobile">
          {user?.username || 'User'}
        </span>
      </div>

      {/* MOBILE BACKDROP OVERLAY */}
      {sidebarOpen && (
        <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />
      )}

      {/* LEFT NAVIGATION & CAPITAL SIDEBAR */}
      <aside className={`app-sidebar ${sidebarOpen ? 'open' : ''}`}>
        {/* BRAND LOGO & HEADER */}
        <div className="sidebar-brand">
          <div className="brand-logo-icon">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
          </div>
          <div>
            <span className="sidebar-brand-name">Fynora</span>
            <span className="sidebar-brand-tag">FINTECH PLATFORM</span>
          </div>
        </div>

        {/* PRIMARY NAVIGATION LINKS */}
        <div className="sidebar-nav-section">
          <span className="sidebar-section-title">MAIN NAVIGATION</span>
          <nav className="sidebar-nav">
            <NavLink
              to="/"
              end
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => (isActive ? 'active' : '')}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="9" />
                <rect x="14" y="3" width="7" height="5" />
                <rect x="14" y="12" width="7" height="9" />
                <rect x="3" y="16" width="7" height="5" />
              </svg>
              <span>Dashboard</span>
            </NavLink>

            <NavLink
              to="/budgets"
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => (isActive ? 'active' : '')}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
              </svg>
              <span>Budgets</span>
            </NavLink>

            <NavLink
              to="/categories"
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => (isActive ? 'active' : '')}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
                <line x1="7" y1="7" x2="7.01" y2="7" />
              </svg>
              <span>Categories</span>
            </NavLink>

            <NavLink
              to="/expenses"
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => (isActive ? 'active' : '')}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
                <line x1="1" y1="10" x2="23" y2="10" />
              </svg>
              <span>Expenses</span>
            </NavLink>

            <NavLink
              to="/reports"
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) => (isActive ? 'active' : '')}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="20" x2="18" y2="10" />
                <line x1="12" y1="20" x2="12" y2="4" />
                <line x1="6" y1="20" x2="6" y2="14" />
              </svg>
              <span>Reports</span>
            </NavLink>
          </nav>
        </div>

        {/* LIVE BUDGETS & REMAINING CAPITAL WIDGET */}
        <div className="sidebar-widget">
          <div className="sidebar-widget-header">
            <span className="sidebar-widget-title">
              {isAdmin ? 'COMPANY CAPITAL' : 'MY BUDGET LIMITS'}
            </span>
            <span
              className={`sidebar-health-pill ${
                utilization > 100 ? 'danger' : utilization > 80 ? 'warning' : 'healthy'
              }`}
            >
              {utilization.toFixed(0)}%
            </span>
          </div>

          <div className="sidebar-metric-main">
            <span className="sidebar-metric-sub">Remaining Balance</span>
            <strong
              className="sidebar-metric-val"
              style={{ color: remaining < 0 ? '#f87171' : '#4ade80' }}
            >
              ₹{Number(remaining).toFixed(0)}
            </strong>
          </div>

          <div className="sidebar-progress-track">
            <div
              className={`sidebar-progress-fill ${
                utilization > 100 ? 'danger' : utilization > 80 ? 'warning' : 'healthy'
              }`}
              style={{ width: `${Math.min(utilization, 100)}%` }}
            />
          </div>

          <div className="sidebar-stats-subrow">
            <span>Spent: ₹{Number(totalSpent).toFixed(0)}</span>
            <span>Allocated: ₹{Number(totalBudget).toFixed(0)}</span>
          </div>
        </div>

        {/* ACTIVE CATEGORIES LIST */}
        <div className="sidebar-categories-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
            <span className="sidebar-section-title" style={{ margin: 0 }}>ACTIVE CATEGORIES</span>
            <span className="sidebar-cat-count">{categories.length}</span>
          </div>
          <div className="sidebar-cat-list">
            {categories.slice(0, 5).map((c) => (
              <NavLink
                key={c.categoryId}
                to="/categories"
                onClick={() => setSidebarOpen(false)}
                className="sidebar-cat-item"
              >
                <span className="cat-dot" />
                <span className="cat-name">{c.name}</span>
              </NavLink>
            ))}
          </div>
        </div>

        {/* FOOTER USER CARD & LOGOUT */}
        <div className="sidebar-footer">
          <div className="sidebar-user-info">
            <div className="sidebar-avatar">
              {(user?.username || 'U')[0].toUpperCase()}
            </div>
            <div className="sidebar-user-details">
              <span className="sidebar-username">{user?.username || 'User'}</span>
              <span className="sidebar-role-badge">
                {isAdmin ? 'ADMINISTRATOR' : 'TEAM MEMBER'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="sidebar-logout-btn"
            title="Sign Out"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT VIEW AREA */}
      <div className="app-main-viewport">
        <main className="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
