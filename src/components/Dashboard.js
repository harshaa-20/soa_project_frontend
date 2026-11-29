import React, { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api';
import { AuthContext } from '../auth/AuthContext';
import DonutChart from './Charts/DonutChart';
import BarChart from './Charts/BarChart';
import AdminForecastModal from './Admin/AdminForecastModal';

export default function Dashboard() {
  const { user, isAdmin } = useContext(AuthContext);
  const userId = user?.userId || 1;

  // General Dashboard State
  const [summary, setSummary] = useState(null);
  const [budgets, setBudgets] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [warnings, setWarnings] = useState([]);

  // Admin AI & Analytics State
  const [forecastData, setForecastData] = useState(null);
  const [categoryForecasts, setCategoryForecasts] = useState([]);
  const [monthlyTrend, setMonthlyTrend] = useState([]);
  const [topUsers, setTopUsers] = useState([]);
  const [budgetAlerts, setBudgetAlerts] = useState([]);
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState('');
  const [isForecastModalOpen, setIsForecastModalOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState('');

  const loadDashboardData = async () => {
    setLoading(true);
    const warns = [];

    try {
      // For Admin: fetch system-wide budgets & expenses so Dashboard matches Budgets page!
      const budgetEndpoint = isAdmin ? '/budgets' : `/budgets/user/${userId}`;
      const expenseEndpoint = isAdmin ? '/expenses' : `/expenses/user/${userId}`;

      const [sumRes, budRes, expRes, catRes] = await Promise.allSettled([
        isAdmin ? api.get('/admin/analytics/summary') : api.get(`/reports/summary/${userId}`),
        api.get(budgetEndpoint),
        api.get(expenseEndpoint),
        api.get('/categories'),
      ]);

      if (sumRes.status === 'fulfilled') {
        setSummary(sumRes.value.data);
      } else {
        warns.push('Summary analytics unavailable');
      }

      if (budRes.status === 'fulfilled') {
        setBudgets(budRes.value.data?.budgets || []);
      } else {
        setBudgets([]);
        warns.push('Budget service unavailable');
      }

      if (expRes.status === 'fulfilled') {
        setExpenses(expRes.value.data?.expenses || []);
      } else {
        setExpenses([]);
        warns.push('Expense service unavailable');
      }

      let activeCategories = [];
      if (catRes.status === 'fulfilled') {
        activeCategories = catRes.value.data?.categories || [];
        setCategories(activeCategories);
      } else {
        warns.push('Category service unavailable');
      }

      // If Admin, also load AI Forecasting & Company Analytics
      if (isAdmin) {
        const [forecastRes, catForecastRes, trendRes, usersRes, alertsRes] = await Promise.allSettled([
          api.get('/admin/forecast/budget'),
          api.get('/admin/forecast/category-wise'),
          api.get(selectedCategoryFilter ? `/admin/analytics/monthly-expenses?categoryId=${selectedCategoryFilter}` : '/admin/analytics/monthly-expenses'),
          api.get('/admin/analytics/top-spending-users'),
          api.get('/admin/analytics/budget-alerts'),
        ]);

        if (forecastRes.status === 'fulfilled') {
          setForecastData(forecastRes.value.data);
        }
        if (catForecastRes.status === 'fulfilled') {
          setCategoryForecasts(catForecastRes.value.data || []);
        }
        if (trendRes.status === 'fulfilled') {
          setMonthlyTrend(trendRes.value.data || []);
        }
        if (usersRes.status === 'fulfilled') {
          setTopUsers(usersRes.value.data || []);
        }
        if (alertsRes.status === 'fulfilled') {
          setBudgetAlerts(alertsRes.value.data || []);
        }
      }
    } catch (err) {
      warns.push(err.message || 'Error loading dashboard');
    } finally {
      setWarnings(warns);
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData();
  }, [userId, isAdmin, selectedCategoryFilter]);

  // Seed Historical Data demo handler
  const handleSeedData = async () => {
    setActionLoading(true);
    setActionMessage('');
    try {
      const res = await api.post('/admin/analytics/seed-historical-data');
      setActionMessage(res.data?.message || 'Seeded 12 months historical data');
      await loadDashboardData();
    } catch (err) {
      setActionMessage(err.response?.data?.message || 'Failed to seed data');
    } finally {
      setActionLoading(false);
    }
  };

  // Calculations for Financial Summary Cards
  // For Admin: uses system-wide data; for regular user: personal data
  const totalBudgetAllocated = budgets.reduce((acc, b) => acc + Number(b.budgetAmount || 0), 0);
  const totalBudgetSpent = budgets.reduce((acc, b) => acc + Number(b.spentAmount || 0), 0);
  const totalExpenses = summary?.totalCompanyExpenses ??
    summary?.totalAmount ??
    expenses.reduce((acc, e) => acc + Number(e.amount || 0), 0);
  const remainingBudget = totalBudgetAllocated - totalExpenses;
  const budgetUtilization = totalBudgetAllocated > 0
    ? ((totalExpenses / totalBudgetAllocated) * 100)
    : 0;
  const transactionCount = summary?.transactionCount ?? expenses.length;
  const activeCategoriesCount = summary?.activeCategoriesCount ?? categories.length;

  const categoryNameById = Object.fromEntries(
    categories.map((c) => [c.categoryId, c.name])
  );

  // Category distribution for donut chart
  const categoryChartData = Object.entries(
    expenses.reduce((acc, exp) => {
      const cid = exp.categoryId || 'Other';
      const cname = categoryNameById[cid] || `Category #${cid}`;
      acc[cname] = (acc[cname] || 0) + Number(exp.amount || 0);
      return acc;
    }, {})
  ).map(([label, value]) => ({ label, value }));

  // Budget comparison chart data
  const budgetChartData = budgets.slice(0, 8).map((b) => ({
    label: categoryNameById[b.categoryId] || `#${b.budgetId}`,
    value: Number(b.budgetAmount || 0),
  }));

  // Monthly trend chart data for admin
  const trendBarData = monthlyTrend.map((m) => ({
    label: m.monthKey ? m.monthKey.slice(5) + '/' + m.monthKey.slice(2, 4) : m.monthKey,
    value: Number(m.expenses || 0),
    budget: Number(m.budget || 0),
  }));

  const forecast = forecastData?.forecast;
  const isInsufficientData = forecastData?.status === 'INSUFFICIENT_DATA';

  return (
    <div className="page">
      {/* PAGE HEADER */}
      <div className="page-header">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <h1>Welcome back, {user?.username || 'User'}</h1>
            {isAdmin && <span className="badge badge-success">Admin Control Center</span>}
          </div>
          <p className="muted">
            {isAdmin ? 'System-Wide Financial Portfolio, Company Analytics & AI Forecasting' : `User ID: ${userId} · Personal Financial Overview`}
          </p>
        </div>
        <div className="actions-row">
          <Link to="/expenses/add" className="btn btn-primary">+ Record Expense</Link>
          {isAdmin && (
            <>
              <Link to="/budgets/add" className="btn btn-secondary">+ Add Budget</Link>
              <Link to="/categories/add" className="btn btn-secondary">+ Add Category</Link>
            </>
          )}
        </div>
      </div>

      {actionMessage && (
        <div className="alert alert-info" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{actionMessage}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setActionMessage('')}>✕</button>
        </div>
      )}

      {warnings.length > 0 && (
        <div className="alert alert-warning">
          Some services could not be reached: {warnings.join(', ')}.
        </div>
      )}

      {loading ? (
        <p className="muted">Loading financial intelligence...</p>
      ) : (
        <>
          {/* ================================================================= */}
          {/* 1. FINANCIAL SUMMARY CARDS                                        */}
          {/* ================================================================= */}
          <div className="stats-grid">
            <div className="stat-card">
              <span className="stat-label">
                {isAdmin ? 'Total Company Expenses' : 'Total Expenses'}
              </span>
              <strong className="stat-value">₹{Number(totalExpenses).toFixed(2)}</strong>
              <span className="stat-sub">{transactionCount} recorded transaction(s)</span>
            </div>

            <div className="stat-card">
              <span className="stat-label">
                {isAdmin ? 'Total Company Budget' : 'Total Budget'}
              </span>
              <strong className="stat-value">₹{Number(totalBudgetAllocated).toFixed(2)}</strong>
              <span className="stat-sub">{budgets.length} active allocation(s)</span>
            </div>

            <div className="stat-card">
              <span className="stat-label">Remaining Budget</span>
              <strong
                className="stat-value"
                style={{ color: remainingBudget < 0 ? '#dc2626' : '#16a34a' }}
              >
                ₹{Number(remainingBudget).toFixed(2)}
              </strong>
              <span className="stat-sub">
                {remainingBudget < 0 ? 'Deficit / Over Limit' : 'Available Capital'}
              </span>
            </div>

            <div className="stat-card">
              <span className="stat-label">Budget Utilization</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.2rem' }}>
                <strong className="stat-value" style={{ margin: 0 }}>
                  {budgetUtilization.toFixed(1)}%
                </strong>
                <span
                  className={`badge ${
                    budgetUtilization > 100
                      ? 'badge-danger'
                      : budgetUtilization > 80
                      ? 'badge-warning'
                      : 'badge-success'
                  }`}
                >
                  {budgetUtilization > 100 ? 'Exceeded' : budgetUtilization > 80 ? 'Heavy Burn' : 'Healthy'}
                </span>
              </div>
              <div className="progress-track" style={{ marginTop: '0.5rem' }}>
                <div
                  className={`progress-fill ${
                    budgetUtilization > 100
                      ? 'fill-danger'
                      : budgetUtilization > 80
                      ? 'fill-warning'
                      : 'fill-safe'
                  }`}
                  style={{ width: `${Math.min(budgetUtilization, 100)}%` }}
                />
              </div>
            </div>

            <div className="stat-card">
              <span className="stat-label">Active Categories</span>
              <strong className="stat-value">{activeCategoriesCount}</strong>
              <span className="stat-sub">
                Peak expense: ₹{Number(summary?.highestExpense || 0).toFixed(2)}
              </span>
            </div>
          </div>

          {/* ================================================================= */}
          {/* 2. AI BUDGET FORECAST CARD (ADMIN ONLY)                          */}
          {/* ================================================================= */}
          {isAdmin && (
            <div className="ai-forecast-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '0.75rem' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <h3 style={{ margin: 0, fontSize: '1.25rem', color: '#0f172a' }}>
                      ✨ AI Budget Forecast
                    </h3>
                    <span className="ai-pill">Random Forest ML</span>
                  </div>
                  <p className="muted" style={{ margin: '0.25rem 0 0', fontSize: '0.85rem' }}>
                    Predictive budget requirement and burn velocity estimation for the upcoming month
                  </p>
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  {isInsufficientData && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={handleSeedData}
                      disabled={actionLoading}
                    >
                      {actionLoading ? 'Seeding...' : '🌱 Seed 12-Month Historical Data'}
                    </button>
                  )}
                  {!isInsufficientData && forecast && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => setIsForecastModalOpen(true)}
                    >
                      View Detailed Forecast →
                    </button>
                  )}
                </div>
              </div>

              {isInsufficientData ? (
                <div style={{ marginTop: '1rem', padding: '1.25rem', background: '#fffbeb', borderRadius: '8px', border: '1px solid #fde68a' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#92400e', fontWeight: 600 }}>
                    <span>ℹ️</span>
                    <span>Insufficient Historical Data</span>
                  </div>
                  <p style={{ margin: '0.4rem 0 0.75rem', fontSize: '0.88rem', color: '#78350f' }}>
                    Insufficient historical data to generate a reliable prediction. Please record more monthly expenses.
                  </p>
                  <p className="muted" style={{ fontSize: '0.8rem', margin: 0 }}>
                    Current historical billing cycles: <strong>{forecastData?.dataPoints || 1}</strong> (Minimum required: <strong>4 cycles</strong>). Click "Seed 12-Month Historical Data" above to test the trained model with 12 months of actual database records.
                  </p>
                </div>
              ) : forecast ? (
                <>
                  <div className="forecast-stats-row">
                    <div className="forecast-metric">
                      <span className="label">Next Month's Predicted Budget</span>
                      <div className="value" style={{ color: '#0284c7' }}>
                        ₹{Number(forecast.predictedBudget || 0).toFixed(2)}
                      </div>
                      <div className={`forecast-delta ${Number(forecast.predictedBudgetChangePct || 0) >= 0 ? 'delta-up' : 'delta-down'}`}>
                        <span>{Number(forecast.predictedBudgetChangePct || 0) >= 0 ? '▲' : '▼'}</span>
                        <span>{Math.abs(Number(forecast.predictedBudgetChangePct || 0))}% recommended change</span>
                      </div>
                    </div>

                    <div className="forecast-metric">
                      <span className="label">Expected Expenses</span>
                      <div className="value" style={{ color: '#0f172a' }}>
                        ₹{Number(forecast.expectedExpenses || 0).toFixed(2)}
                      </div>
                      <span className="muted" style={{ fontSize: '0.78rem' }}>Predicted monthly expense burn</span>
                    </div>

                    <div className="forecast-metric">
                      <span className="label">Current Active Budget</span>
                      <div className="value">
                        ₹{Number(forecast.currentBudget || totalBudgetAllocated).toFixed(2)}
                      </div>
                      <span className="muted" style={{ fontSize: '0.78rem' }}>Baseline portfolio ceiling</span>
                    </div>

                    <div className="forecast-metric">
                      <span className="label">Predicted Budget Change</span>
                      <div className="value" style={{ color: Number(forecast.predictedBudgetChange || 0) >= 0 ? '#d97706' : '#16a34a' }}>
                        {Number(forecast.predictedBudgetChange || 0) >= 0 ? '+' : ''}₹{Number(forecast.predictedBudgetChange || 0).toFixed(2)}
                      </div>
                      <span className="muted" style={{ fontSize: '0.78rem' }}>Capital reallocation variance</span>
                    </div>
                  </div>

                  {/* MINI FORECAST VISUAL COMPARISON */}
                  <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem', fontSize: '0.85rem' }}>
                      <span style={{ fontWeight: 600, color: '#334155' }}>Forecast Capital Distribution</span>
                      <span className="muted" style={{ fontSize: '0.78rem' }}>
                        MAE: ₹{Number(forecastData?.modelEvaluations?.mae || 0).toFixed(0)} &middot; RMSE: ₹{Number(forecastData?.modelEvaluations?.rmse || 0).toFixed(0)}
                      </span>
                    </div>
                    <BarChart
                      data={[
                        { label: 'Current Budget', value: forecast.currentBudget || totalBudgetAllocated, color: '#64748b' },
                        { label: 'Expected Spend', value: forecast.expectedExpenses, color: '#ef4444' },
                        { label: 'AI Next Budget', value: forecast.predictedBudget, color: '#0284c7' },
                      ]}
                      height={160}
                      formatValue={(v) => `₹${Number(v).toFixed(0)}`}
                    />
                  </div>
                </>
              ) : null}
            </div>
          )}

          {/* ================================================================= */}
          {/* 3. BUDGET ALERTS SECTION (ADMIN ONLY)                            */}
          {/* ================================================================= */}
          {isAdmin && budgetAlerts.length > 0 && (
            <div className="card" style={{ marginBottom: '1.5rem' }}>
              <div className="card-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <h3>⚠️ Real-Time Budget Alerts</h3>
                  <span className="badge badge-warning">{budgetAlerts.length} Active</span>
                </div>
                <span className="muted" style={{ fontSize: '0.82rem' }}>Automated cap, velocity &amp; threshold monitoring</span>
              </div>
              <div className="alerts-container">
                {budgetAlerts.map((a) => (
                  <div
                    key={a.id}
                    className={`alert-item ${
                      a.severity === 'CRITICAL'
                        ? 'alert-critical'
                        : a.severity === 'WARNING'
                        ? 'alert-warning'
                        : 'alert-info'
                    }`}
                  >
                    <div className="alert-item-content">
                      <h5>{a.title}</h5>
                      <p>{a.message}</p>
                    </div>
                    <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>₹{Number(a.amount || 0).toFixed(2)}</span>
                      <div className="muted" style={{ fontSize: '0.74rem' }}>{a.date}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* 4. COMPANY SPENDING ANALYTICS (MONTHLY TREND & TOP USERS)         */}
          {/* ================================================================= */}
          {isAdmin && (
            <div className="two-col" style={{ marginBottom: '1.5rem' }}>
              {/* Monthly Company Expense Trend Chart */}
              <div className="card">
                <div className="card-header" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div>
                    <h3>Company Spending Velocity</h3>
                    <span className="muted" style={{ fontSize: '0.8rem' }}>Monthly actual expenses vs. allocated budgets</span>
                  </div>
                  <select
                    value={selectedCategoryFilter}
                    onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                    style={{ padding: '0.3rem 0.6rem', fontSize: '0.82rem' }}
                  >
                    <option value="">All Categories</option>
                    {categories.map((c) => (
                      <option key={c.categoryId} value={c.categoryId}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {trendBarData.length === 0 ? (
                  <p className="muted" style={{ textAlign: 'center', padding: '1.5rem' }}>No monthly trend records yet.</p>
                ) : (
                  <BarChart
                    data={trendBarData}
                    height={210}
                    formatValue={(v) => `₹${Number(v).toFixed(0)}`}
                  />
                )}
              </div>

              {/* Top Spending Users */}
              <div className="card">
                <div className="card-header">
                  <h3>Top Spending Users</h3>
                  <span className="muted" style={{ fontSize: '0.8rem' }}>Ranked by cumulative spend</span>
                </div>
                {topUsers.length === 0 ? (
                  <p className="muted">No user transactions recorded.</p>
                ) : (
                  <div style={{ overflowX: 'auto' }}>
                    <table className="data-table" style={{ fontSize: '0.84rem' }}>
                      <thead>
                        <tr>
                          <th>User</th>
                          <th>Total Expenses</th>
                          <th>Allocated</th>
                          <th>Utilization</th>
                          <th>Remaining</th>
                        </tr>
                      </thead>
                      <tbody>
                        {topUsers.slice(0, 6).map((u) => (
                          <tr key={u.userId}>
                            <td>
                              <div style={{ fontWeight: 600 }}>{u.userName}</div>
                              <div className="muted" style={{ fontSize: '0.75rem' }}>ID #{u.userId}</div>
                            </td>
                            <td style={{ fontWeight: 700, color: '#0f172a' }}>
                              ₹{Number(u.totalExpenses).toFixed(2)}
                            </td>
                            <td>₹{Number(u.allocatedBudget).toFixed(2)}</td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                                  {Number(u.budgetUtilization).toFixed(0)}%
                                </span>
                                <div className="progress-track" style={{ flex: 1, minWidth: '45px', margin: 0 }}>
                                  <div
                                    className={`progress-fill ${
                                      u.budgetUtilization > 100
                                        ? 'fill-danger'
                                        : u.budgetUtilization > 80
                                        ? 'fill-warning'
                                        : 'fill-safe'
                                    }`}
                                    style={{ width: `${Math.min(u.budgetUtilization, 100)}%` }}
                                  />
                                </div>
                              </div>
                            </td>
                            <td style={{ color: u.remainingBudget < 0 ? '#dc2626' : '#16a34a', fontWeight: 600 }}>
                              ₹{Number(u.remainingBudget).toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* 5. CATEGORY-WISE BUDGET FORECAST (ADMIN ONLY)                     */}
          {/* ================================================================= */}
          {isAdmin && categoryForecasts.length > 0 && (
            <div className="card" style={{ marginBottom: '1.5rem' }}>
              <div className="card-header">
                <div>
                  <h3>Category-Wise AI Budget Forecast</h3>
                  <p className="muted" style={{ fontSize: '0.82rem', margin: '0.2rem 0 0' }}>
                    Historical actuals, predicted expenses &amp; recommended next-month budget caps per category
                  </p>
                </div>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th>Current Budget</th>
                      <th>Historical Expenses</th>
                      <th>Predicted Expenses</th>
                      <th>Recommended Budget</th>
                      <th>Variance</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categoryForecasts.map((c) => (
                      <tr key={c.categoryId}>
                        <td style={{ fontWeight: 600 }}>{c.categoryName}</td>
                        <td>₹{Number(c.currentBudget).toFixed(2)}</td>
                        <td>₹{Number(c.historicalExpenses).toFixed(2)}</td>
                        <td style={{ color: '#0f172a', fontWeight: 600 }}>
                          ₹{Number(c.predictedExpenses).toFixed(2)}
                        </td>
                        <td style={{ color: '#0284c7', fontWeight: 700 }}>
                          ₹{Number(c.recommendedBudget).toFixed(2)}
                        </td>
                        <td style={{ color: c.variance >= 0 ? '#d97706' : '#16a34a', fontWeight: 600 }}>
                          {c.variance >= 0 ? '+' : ''}₹{Number(c.variance).toFixed(2)}
                          <span style={{ fontSize: '0.75rem', color: '#64748b', marginLeft: '0.3rem' }}>
                            ({c.variancePct >= 0 ? '+' : ''}{Number(c.variancePct).toFixed(1)}%)
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* 6. OVERVIEW CHARTS & RECENT ACTIVITY                              */}
          {/* ================================================================= */}
          <div className="two-col" style={{ marginBottom: '1.5rem' }}>
            <div className="card">
              <div className="card-header">
                <h3>Expense Distribution by Category</h3>
              </div>
              <DonutChart
                data={categoryChartData}
                size={190}
                formatValue={(v) => `₹${Number(v).toFixed(0)}`}
              />
            </div>

            <div className="card">
              <div className="card-header">
                <h3>Allocated Budgets Breakdown</h3>
              </div>
              {budgetChartData.length === 0 ? (
                <p className="muted" style={{ padding: '1rem', textAlign: 'center' }}>No active budgets configured</p>
              ) : (
                <BarChart
                  data={budgetChartData}
                  height={200}
                  formatValue={(v) => `₹${Number(v).toFixed(0)}`}
                />
              )}
            </div>
          </div>

          <div className="two-col">
            <div className="card">
              <div className="card-header">
                <h3>Recent Expenses</h3>
                <Link to="/expenses">View all</Link>
              </div>
              {expenses.length === 0 ? (
                <p className="muted">No expenses recorded yet.</p>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Category</th>
                      <th>Description</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expenses.slice(0, 5).map((e) => (
                      <tr key={e.expenseId}>
                        <td>{e.expenseDate}</td>
                        <td>{categoryNameById[e.categoryId] || `#${e.categoryId}`}</td>
                        <td>{e.description || '-'}</td>
                        <td>₹{Number(e.amount).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h3>{isAdmin ? 'Active Company Budgets' : 'Your Budgets'}</h3>
                <Link to="/budgets">View all</Link>
              </div>
              {budgets.length === 0 ? (
                <p className="muted">No budgets configured yet.</p>
              ) : (
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Category</th>
                      <th>Budget</th>
                      <th>Spent</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {budgets.slice(0, 5).map((b) => (
                      <tr key={b.budgetId}>
                        <td>{categoryNameById[b.categoryId] || `#${b.categoryId}`}</td>
                        <td>₹{Number(b.budgetAmount).toFixed(2)}</td>
                        <td>₹{Number(b.spentAmount || 0).toFixed(2)}</td>
                        <td><span className="badge">{b.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </>
      )}

      {/* DETAILED FORECAST MODAL */}
      <AdminForecastModal
        isOpen={isForecastModalOpen}
        onClose={() => setIsForecastModalOpen(false)}
        forecastData={forecastData}
        categoryData={categoryForecasts}
      />
    </div>
  );
}
