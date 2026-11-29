import React, { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';
import { AuthContext } from '../../auth/AuthContext';
import DonutChart from '../Charts/DonutChart';
import BarChart from '../Charts/BarChart';
import { downloadCSV, printFinancialStatement } from '../../utils/exportUtils';

export default function BudgetList() {
  const { user, isAdmin } = useContext(AuthContext);
  const userId = user?.userId || 1;
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [scope, setScope] = useState(isAdmin ? 'all' : 'user');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // 'all', 'healthy', 'at-risk', 'exceeded'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadBudgets = async (selectedScope) => {
    setLoading(true);
    setError('');
    try {
      const endpoint = selectedScope === 'all' ? '/budgets' : `/budgets/user/${userId}`;
      const [budRes, catRes] = await Promise.allSettled([
        api.get(endpoint),
        api.get('/categories'),
      ]);

      if (budRes.status === 'fulfilled') {
        setBudgets(budRes.value.data?.budgets || []);
      } else if (budRes.reason?.response?.status === 404) {
        setBudgets([]);
      } else {
        throw budRes.reason;
      }

      if (catRes.status === 'fulfilled') {
        setCategories(catRes.value.data?.categories || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load budgets');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBudgets(scope);
  }, [scope, userId]);

  const handleDelete = async (budgetId) => {
    if (!window.confirm(`Delete budget #${budgetId}?`)) return;
    try {
      await api.delete(`/budgets/${budgetId}`);
      setBudgets((prev) => prev.filter((b) => b.budgetId !== budgetId));
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to delete budget');
    }
  };

  const categoryNameById = Object.fromEntries(
    categories.map((c) => [c.categoryId, c.name])
  );

  // Financial Analytics Calculations
  const totalBudgetAllocated = budgets.reduce((acc, b) => acc + Number(b.budgetAmount || 0), 0);
  const totalBudgetSpent = budgets.reduce((acc, b) => acc + Number(b.spentAmount || 0), 0);
  const netRemaining = totalBudgetAllocated - totalBudgetSpent;
  const overallUtilization = totalBudgetAllocated > 0
    ? ((totalBudgetSpent / totalBudgetAllocated) * 100)
    : 0;

  // Identify at-risk budgets (utilization >= 80% or exceeded)
  const atRiskBudgets = budgets.filter((b) => {
    const bAmt = Number(b.budgetAmount || 0);
    const sAmt = Number(b.spentAmount || 0);
    return bAmt > 0 && (sAmt / bAmt) >= 0.8;
  });

  // Top spending category
  const categorySpendMap = budgets.reduce((acc, b) => {
    const cname = categoryNameById[b.categoryId] || `Category #${b.categoryId}`;
    acc[cname] = (acc[cname] || 0) + Number(b.spentAmount || 0);
    return acc;
  }, {});
  const topSpentCategoryEntry = Object.entries(categorySpendMap).sort((a, b) => b[1] - a[1])[0];

  // Group budgets by Category for Allocation Donut Chart
  const categoryAllocationData = Object.entries(
    budgets.reduce((acc, b) => {
      const cname = categoryNameById[b.categoryId] || `Category #${b.categoryId}`;
      acc[cname] = (acc[cname] || 0) + Number(b.budgetAmount || 0);
      return acc;
    }, {})
  ).map(([label, value]) => ({ label, value }));

  // Filtered budgets for the table
  const filteredBudgets = budgets.filter((b) => {
    const cname = (categoryNameById[b.categoryId] || `Category #${b.categoryId}`).toLowerCase();
    const matchesSearch = cname.includes(searchTerm.toLowerCase());
    if (!matchesSearch) return false;

    const bAmt = Number(b.budgetAmount || 0);
    const sAmt = Number(b.spentAmount || 0);
    const pct = bAmt > 0 ? (sAmt / bAmt) * 100 : 0;

    if (filterStatus === 'at-risk') return pct >= 80 && pct <= 100;
    if (filterStatus === 'exceeded') return pct > 100;
    if (filterStatus === 'healthy') return pct < 80;
    return true;
  });

  const handleDownloadBudgetsCSV = () => {
    const filename = `Fynora_Budget_Portfolio_${scope}_${currentYear}.csv`;
    const headers = [
      { label: 'Budget ID', key: 'budgetId' },
      { label: 'User ID', key: 'userId' },
      { label: 'Category', key: 'categoryName' },
      { label: 'Allocated Limit (₹)', key: 'budgetAmount' },
      { label: 'Spent Amount (₹)', key: 'spentAmount' },
      { label: 'Remaining (₹)', key: 'remaining' },
      { label: 'Utilization (%)', key: 'utilization' },
      { label: 'Start Date', key: 'startDate' },
      { label: 'End Date', key: 'endDate' },
      { label: 'Status', key: 'status' },
    ];
    const rows = filteredBudgets.map((b) => {
      const bAmt = Number(b.budgetAmount || 0);
      const sAmt = Number(b.spentAmount || 0);
      return {
        ...b,
        categoryName: categoryNameById[b.categoryId] || `Category #${b.categoryId}`,
        remaining: (bAmt - sAmt).toFixed(2),
        utilization: (bAmt > 0 ? (sAmt / bAmt) * 100 : 0).toFixed(1),
      };
    });
    downloadCSV(filename, headers, rows);
  };

  const handlePrintBudgetStatement = () => {
    const metrics = [
      { label: 'Total Allocated', value: `₹${totalBudgetAllocated.toFixed(2)}` },
      { label: 'Total Expensed', value: `₹${totalBudgetSpent.toFixed(2)}` },
      { label: 'Net Headroom', value: `₹${netRemaining.toFixed(2)}` },
      { label: 'Portfolio Health', value: `${overallUtilization.toFixed(1)}%` },
    ];
    const headers = ['ID', 'User', 'Category', 'Allocated', 'Spent', 'Remaining', 'Utilization %', 'Timeline', 'Status'];
    const rows = filteredBudgets.map((b) => {
      const bAmt = Number(b.budgetAmount || 0);
      const sAmt = Number(b.spentAmount || 0);
      const rem = bAmt - sAmt;
      const pct = bAmt > 0 ? (sAmt / bAmt) * 100 : 0;
      return [
        `#${b.budgetId}`,
        `User #${b.userId}`,
        categoryNameById[b.categoryId] || `Category #${b.categoryId}`,
        `₹${bAmt.toFixed(2)}`,
        `₹${sAmt.toFixed(2)}`,
        `₹${rem.toFixed(2)}`,
        `${pct.toFixed(0)}%`,
        `${b.startDate} to ${b.endDate}`,
        b.status,
      ];
    });
    printFinancialStatement({
      title: 'Budget Allocation & Capital Utilization Statement',
      subtitle: `Scope: ${scope === 'all' ? 'All Organization Portfolios' : 'Personal Budgets'} · Active Allocations: ${budgets.length}`,
      metrics,
      tableHeaders: headers,
      tableRows: rows,
    });
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Budgets &amp; Allocation Analysis</h1>
          <p className="muted">Track spending limits, burn rates, and portfolio capacity</p>
        </div>
        <div className="actions-row">
          <button type="button" className="btn btn-secondary" onClick={handleDownloadBudgetsCSV} title="Download CSV">
            📥 Export CSV
          </button>
          <button type="button" className="btn btn-secondary" onClick={handlePrintBudgetStatement} title="Print or Save PDF">
            🖨️ Export PDF
          </button>
          <Link to={`/budgets/yearly/${currentYear}`} className="btn btn-secondary">
            Yearly Analysis
          </Link>
          <Link to={`/budgets/monthly/${currentYear}/${currentMonth}`} className="btn btn-secondary">
            Monthly Analysis
          </Link>
          {isAdmin && (
            <Link to="/budgets/add" className="btn btn-primary">+ Add Budget</Link>
          )}
        </div>
      </div>

      {isAdmin && (
        <div className="filter-bar">
          <button
            type="button"
            className={`btn ${scope === 'all' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setScope('all')}
          >
            All Budgets (System-wide)
          </button>
          <button
            type="button"
            className={`btn ${scope === 'user' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setScope('user')}
          >
            My Budgets (Personal)
          </button>
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      {/* Warning Alert if any budgets are close to or over budget */}
      {atRiskBudgets.length > 0 && (
        <div className="alert alert-warning" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <span style={{ fontSize: '1.25rem' }}>⚠️</span>
          <div>
            <strong>Budget Alert:</strong> {atRiskBudgets.length} budget(s) have reached or exceeded 80% utilization:
            {' '}{atRiskBudgets.map((b) => categoryNameById[b.categoryId] || `#${b.categoryId}`).join(', ')}.
          </div>
        </div>
      )}

      {loading ? (
        <p className="muted">Loading budgets and analytics...</p>
      ) : budgets.length === 0 ? (
        <div className="card">
          <p className="muted">No budgets configured yet.</p>
        </div>
      ) : (
        <div className="stack-lg">
          {/* ANALYTICS STAT CARDS */}
          <div className="stats-grid">
            <div className="stat-card">
              <span className="stat-label">Total Allocated</span>
              <strong className="stat-value">₹{totalBudgetAllocated.toFixed(2)}</strong>
              <span className="stat-sub">{budgets.length} active allocation(s)</span>
            </div>

            <div className="stat-card">
              <span className="stat-label">Total Spent</span>
              <strong className="stat-value" style={{ color: '#0f172a' }}>
                ₹{totalBudgetSpent.toFixed(2)}
              </strong>
              <span className="stat-sub">
                {topSpentCategoryEntry ? `Top: ${topSpentCategoryEntry[0]} (₹${topSpentCategoryEntry[1].toFixed(0)})` : 'Across recorded expenses'}
              </span>
            </div>

            <div className="stat-card">
              <span className="stat-label">Remaining Balance</span>
              <strong
                className="stat-value"
                style={{ color: netRemaining < 0 ? '#dc2626' : '#16a34a' }}
              >
                ₹{netRemaining.toFixed(2)}
              </strong>
              <span className="stat-sub">
                {netRemaining < 0 ? 'Over budget limit' : 'Safe to spend'}
              </span>
            </div>

            <div className="stat-card">
              <span className="stat-label">Portfolio Health</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.2rem' }}>
                <strong className="stat-value" style={{ margin: 0 }}>
                  {overallUtilization.toFixed(1)}%
                </strong>
                <span
                  className={`badge ${
                    overallUtilization > 100
                      ? 'badge-danger'
                      : overallUtilization > 80
                      ? 'badge-warning'
                      : 'badge-success'
                  }`}
                >
                  {overallUtilization > 100 ? 'Exceeded' : overallUtilization > 80 ? 'Warning' : 'Healthy'}
                </span>
              </div>
              <div className="progress-track" style={{ marginTop: '0.5rem' }}>
                <div
                  className={`progress-fill ${
                    overallUtilization > 100
                      ? 'fill-danger'
                      : overallUtilization > 80
                      ? 'fill-warning'
                      : 'fill-safe'
                  }`}
                  style={{ width: `${Math.min(overallUtilization, 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* VISUAL CHARTS & PROGRESS BREAKDOWN */}
          <div className="two-col">
            {/* Category Allocation Donut */}
            <div className="card">
              <div className="card-header">
                <h3>Budget Allocation by Category</h3>
              </div>
              <DonutChart
                data={categoryAllocationData}
                size={185}
                formatValue={(v) => `₹${Number(v).toFixed(0)}`}
              />
            </div>

            {/* Detailed Utilization Progress Meters */}
            <div className="card">
              <div className="card-header">
                <h3>Category Utilization &amp; Burn Progress</h3>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {budgets.slice(0, 5).map((b) => {
                  const bAmt = Number(b.budgetAmount || 0);
                  const sAmt = Number(b.spentAmount || 0);
                  const rem = bAmt - sAmt;
                  const pct = bAmt > 0 ? (sAmt / bAmt) * 100 : 0;
                  const cname = categoryNameById[b.categoryId] || `Category #${b.categoryId}`;

                  return (
                    <div key={b.budgetId} className="util-item">
                      <div className="util-header">
                        <span>{cname}</span>
                        <span style={{ color: pct > 100 ? '#dc2626' : pct > 80 ? '#d97706' : '#16a34a', fontWeight: 600 }}>
                          {pct.toFixed(0)}%
                        </span>
                      </div>
                      <div className="progress-track">
                        <div
                          className={`progress-fill ${
                            pct > 100 ? 'fill-danger' : pct > 80 ? 'fill-warning' : 'fill-safe'
                          }`}
                          style={{ width: `${Math.min(pct, 100)}%` }}
                        />
                      </div>
                      <div className="util-stats">
                        <span>Spent: ₹{sAmt.toFixed(0)} / ₹{bAmt.toFixed(0)}</span>
                        <span>Rem: ₹{rem.toFixed(0)}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* COMPLETE BUDGETS TABLE WITH SEARCH & STATUS FILTERS */}
          <div className="card">
            <div className="card-header" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
              <div>
                <h3>Configured Budget Records</h3>
                <span className="muted">{filteredBudgets.length} of {budgets.length} shown</span>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  placeholder="Filter category..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  style={{ padding: '0.35rem 0.65rem', fontSize: '0.85rem', width: '160px' }}
                />
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  style={{ padding: '0.35rem 0.65rem', fontSize: '0.85rem' }}
                >
                  <option value="all">All Portfolios</option>
                  <option value="healthy">Healthy (&lt; 80%)</option>
                  <option value="at-risk">At Risk (80-100%)</option>
                  <option value="exceeded">Exceeded (&gt; 100%)</option>
                </select>
              </div>
            </div>

            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>User</th>
                  <th>Category</th>
                  <th>Budget Limit</th>
                  <th>Spent</th>
                  <th>Remaining</th>
                  <th>Utilization</th>
                  <th>Period</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredBudgets.map((b) => {
                  const bAmt = Number(b.budgetAmount || 0);
                  const sAmt = Number(b.spentAmount || 0);
                  const remaining = bAmt - sAmt;
                  const pct = bAmt > 0 ? (sAmt / bAmt) * 100 : 0;

                  return (
                    <tr key={b.budgetId}>
                      <td>#{b.budgetId}</td>
                      <td>User #{b.userId}</td>
                      <td style={{ fontWeight: 600 }}>
                        {categoryNameById[b.categoryId] || `Category #${b.categoryId}`}
                      </td>
                      <td>₹{bAmt.toFixed(2)}</td>
                      <td>₹{sAmt.toFixed(2)}</td>
                      <td className={remaining < 0 ? 'text-danger' : 'text-success'} style={{ fontWeight: 600 }}>
                        ₹{remaining.toFixed(2)}
                      </td>
                      <td style={{ minWidth: '110px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                          <span style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                            {pct.toFixed(0)}%
                          </span>
                          <div className="progress-track" style={{ flex: 1, margin: 0 }}>
                            <div
                              className={`progress-fill ${
                                pct > 100 ? 'fill-danger' : pct > 80 ? 'fill-warning' : 'fill-safe'
                              }`}
                              style={{ width: `${Math.min(pct, 100)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="muted" style={{ fontSize: '0.82rem' }}>
                        {b.startDate} &rarr; {b.endDate}
                      </td>
                      <td>
                        <span className={`badge ${b.status === 'ACTIVE' ? 'badge-success' : 'badge-warning'}`}>
                          {b.status}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDelete(b.budgetId)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
