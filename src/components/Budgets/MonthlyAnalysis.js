import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../../api';
import BarChart from '../Charts/BarChart';
import DonutChart from '../Charts/DonutChart';
import { downloadCSV, printFinancialStatement } from '../../utils/exportUtils';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export default function MonthlyAnalysis() {
  const { year, month } = useParams();
  const navigate = useNavigate();
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(Number(year) || now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(Number(month) || now.getMonth() + 1);
  const [data, setData] = useState(null);
  const [monthBudgets, setMonthBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const targetYear = Number(year) || now.getFullYear();
    const targetMonth = Number(month) || now.getMonth() + 1;
    setSelectedYear(targetYear);
    setSelectedMonth(targetMonth);
    let active = true;

    async function fetchMonthly() {
      setLoading(true);
      setError('');
      try {
        const [analysisRes, allBudgetsRes, catRes] = await Promise.allSettled([
          api.get(`/budgets/analysis/monthly/${targetYear}/${targetMonth}`),
          api.get('/budgets'),
          api.get('/categories'),
        ]);

        if (catRes.status === 'fulfilled') {
          setCategories(catRes.value.data?.categories || []);
        }

        let relevantBudgets = [];
        if (allBudgetsRes.status === 'fulfilled') {
          const budgets = allBudgetsRes.value.data?.budgets || [];
          relevantBudgets = budgets.filter((b) => {
            if (!b.startDate || !b.endDate) return false;
            const s = new Date(b.startDate);
            const e = new Date(b.endDate);
            const sy = s.getFullYear();
            const sm = s.getMonth() + 1;
            const ey = e.getFullYear();
            const em = e.getMonth() + 1;
            return (
              (targetYear > sy || (targetYear === sy && targetMonth >= sm)) &&
              (targetYear < ey || (targetYear === ey && targetMonth <= em))
            );
          });
        }

        if (active) {
          setMonthBudgets(relevantBudgets);

          if (analysisRes.status === 'fulfilled' && analysisRes.value.data) {
            setData(analysisRes.value.data);
          } else {
            const totalBudget = relevantBudgets.reduce((acc, b) => acc + Number(b.budgetAmount || 0), 0);
            const totalSpent = relevantBudgets.reduce((acc, b) => acc + Number(b.spentAmount || 0), 0);
            setData({
              year: targetYear,
              month: targetMonth,
              totalBudget,
              totalSpent,
              remaining: totalBudget - totalSpent,
            });
          }
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || err.message || 'Failed to load monthly analysis');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchMonthly();
    return () => {
      active = false;
    };
  }, [year, month]);

  const handleGo = (e) => {
    e.preventDefault();
    navigate(`/budgets/monthly/${selectedYear}/${selectedMonth}`);
  };

  const categoryNameById = Object.fromEntries(
    categories.map((c) => [c.categoryId, c.name])
  );

  const totalB = Number(data?.totalBudget || 0);
  const totalS = Number(data?.totalSpent || 0);
  const remaining = Number(data?.remaining || 0);
  const utilization = totalB > 0 ? (totalS / totalB) * 100 : 0;
  const daysInMonth = new Date(selectedYear, selectedMonth, 0).getDate();

  const isCurrentMonth = selectedYear === now.getFullYear() && selectedMonth === (now.getMonth() + 1);
  const currentDay = isCurrentMonth ? now.getDate() : daysInMonth;
  const daysPassed = Math.max(1, currentDay);
  const daysLeft = Math.max(0, daysInMonth - currentDay);
  const dailyBurn = totalS / daysPassed;
  const projectedMonthEndSpend = dailyBurn * daysInMonth;
  const projectedOverspend = projectedMonthEndSpend - totalB;
  const dailyBudgetRemaining = daysLeft > 0 ? Math.max(0, remaining) / daysLeft : 0;

  // Donut chart category data for the month
  const categoryAllocationData = Object.entries(
    monthBudgets.reduce((acc, b) => {
      const cname = categoryNameById[b.categoryId] || `Category #${b.categoryId}`;
      acc[cname] = (acc[cname] || 0) + Number(b.budgetAmount || 0);
      return acc;
    }, {})
  ).map(([label, value]) => ({ label, value }));

  const handleExportMonthlyCSV = () => {
    const filename = `Fynora_Monthly_Budget_Analysis_${MONTH_NAMES[selectedMonth - 1]}_${selectedYear}.csv`;
    const headers = [
      { label: 'Category', key: 'categoryName' },
      { label: 'Budget Limit (₹)', key: 'budgetAmount' },
      { label: 'Spent Amount (₹)', key: 'spentAmount' },
      { label: 'Remaining (₹)', key: 'remaining' },
      { label: 'Burn Rate (%)', key: 'utilization' },
      { label: 'Start Date', key: 'startDate' },
      { label: 'End Date', key: 'endDate' },
      { label: 'Status', key: 'status' },
    ];
    const rows = monthBudgets.map((b) => {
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

  const handlePrintMonthlyStatement = () => {
    const metrics = [
      { label: 'Total Allocated', value: `₹${totalB.toFixed(2)}`, sub: `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}` },
      { label: 'Total Spent', value: `₹${totalS.toFixed(2)}`, sub: `Burn: ₹${dailyBurn.toFixed(2)}/day` },
      { label: 'Remaining Balance', value: `₹${remaining.toFixed(2)}`, sub: `${daysLeft} days left` },
      { label: 'Budget Burn Rate', value: `${utilization.toFixed(1)}%` },
    ];
    const headers = ['Category', 'Budget Limit', 'Spent', 'Remaining', 'Utilization %', 'Timeline', 'Status'];
    const rows = monthBudgets.map((b) => {
      const bAmt = Number(b.budgetAmount || 0);
      const sAmt = Number(b.spentAmount || 0);
      const rem = bAmt - sAmt;
      const pct = bAmt > 0 ? (sAmt / bAmt) * 100 : 0;
      return [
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
      title: `Monthly Budget Analysis Statement (${MONTH_NAMES[selectedMonth - 1]} ${selectedYear})`,
      subtitle: `Burn Velocity: ₹${dailyBurn.toFixed(2)}/day · Projected Month-End: ₹${projectedMonthEndSpend.toFixed(2)}`,
      metrics,
      tableHeaders: headers,
      tableRows: rows,
    });
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Monthly Budget Analysis</h1>
          <p className="muted">
            {MONTH_NAMES[selectedMonth - 1]} {selectedYear} &middot; Financial capacity, burn velocity &amp; projections
          </p>
        </div>
        <div className="actions-row">
          <button type="button" className="btn btn-secondary" onClick={handleExportMonthlyCSV} title="Export Monthly CSV">
            📥 Export CSV
          </button>
          <button type="button" className="btn btn-secondary" onClick={handlePrintMonthlyStatement} title="Print or Save PDF">
            🖨️ Export PDF
          </button>
          <Link to={`/budgets/yearly/${selectedYear}`} className="btn btn-secondary">
            View {selectedYear} Yearly
          </Link>
          <Link to="/budgets" className="btn btn-secondary">
            Back to Budgets
          </Link>
        </div>
      </div>

      <form onSubmit={handleGo} className="filter-bar">
        <label style={{ fontSize: '0.88rem', fontWeight: 600, color: '#334155' }}>Select Month &amp; Year:</label>
        <select
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(Number(e.target.value))}
        >
          {MONTH_NAMES.map((name, idx) => (
            <option key={name} value={idx + 1}>
              {name}
            </option>
          ))}
        </select>
        <input
          type="number"
          value={selectedYear}
          onChange={(e) => setSelectedYear(Number(e.target.value))}
          min="2000"
          max="2100"
        />
        <button type="submit" className="btn btn-primary">Run Analysis</button>
      </form>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <p className="muted">Loading monthly budget intelligence...</p>
      ) : data ? (
        <div className="stack-lg">
          {/* STAT CARDS */}
          <div className="stats-grid">
            <div className="stat-card">
              <span className="stat-label">Total Allocated</span>
              <strong className="stat-value">₹{totalB.toFixed(2)}</strong>
              <span className="stat-sub">{monthBudgets.length} active allocation(s)</span>
            </div>

            <div className="stat-card">
              <span className="stat-label">Total Spent</span>
              <strong className="stat-value" style={{ color: '#0f172a' }}>
                ₹{totalS.toFixed(2)}
              </strong>
              <span className="stat-sub">Burn velocity: ₹{dailyBurn.toFixed(2)} / day</span>
            </div>

            <div className="stat-card">
              <span className="stat-label">Remaining Balance</span>
              <strong
                className="stat-value"
                style={{ color: remaining < 0 ? '#dc2626' : '#16a34a' }}
              >
                ₹{remaining.toFixed(2)}
              </strong>
              <span className="stat-sub">
                {remaining < 0 ? 'Budget exceeded' : `${daysLeft} days left in cycle`}
              </span>
            </div>

            <div className="stat-card">
              <span className="stat-label">Budget Burn Rate</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.2rem' }}>
                <strong className="stat-value" style={{ margin: 0 }}>
                  {utilization.toFixed(1)}%
                </strong>
                <span
                  className={`badge ${
                    utilization > 100
                      ? 'badge-danger'
                      : utilization > 80
                      ? 'badge-warning'
                      : 'badge-success'
                  }`}
                >
                  {utilization > 100 ? 'Exceeded' : utilization > 80 ? 'High Burn' : 'Healthy'}
                </span>
              </div>
              <div className="progress-track" style={{ marginTop: '0.5rem' }}>
                <div
                  className={`progress-fill ${
                    utilization > 100
                      ? 'fill-danger'
                      : utilization > 80
                      ? 'fill-warning'
                      : 'fill-safe'
                  }`}
                  style={{ width: `${Math.min(utilization, 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* FINANCIAL INTELLIGENCE & FORECASTING CARD */}
          <div className="card" style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
            <div className="card-header">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span>🎯</span> Monthly Run-Rate &amp; Predictive Insights
              </h3>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginTop: '0.5rem' }}>
              <div>
                <span className="stat-label">Projected Month-End Spend</span>
                <div style={{ fontSize: '1.25rem', fontWeight: 700, color: projectedOverspend > 0 ? '#dc2626' : '#0f172a' }}>
                  ₹{projectedMonthEndSpend.toFixed(2)}
                </div>
                <span className="stat-sub">
                  {projectedOverspend > 0
                    ? `⚠️ Projected to overspend by ₹${projectedOverspend.toFixed(2)}`
                    : `✅ Within budget limit with ₹${Math.abs(projectedOverspend).toFixed(2)} surplus`}
                </span>
              </div>

              <div>
                <span className="stat-label">Safe Daily Allowance</span>
                <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0284c7' }}>
                  ₹{dailyBudgetRemaining.toFixed(2)} / day
                </div>
                <span className="stat-sub">
                  {daysLeft > 0 ? `Target max spending for remaining ${daysLeft} days` : 'Cycle ended'}
                </span>
              </div>

              <div>
                <span className="stat-label">Cycle Progress</span>
                <div style={{ fontSize: '1.25rem', fontWeight: 700, color: '#334155' }}>
                  Day {currentDay} of {daysInMonth}
                </div>
                <span className="stat-sub">
                  {((currentDay / daysInMonth) * 100).toFixed(0)}% of month elapsed
                </span>
              </div>
            </div>
          </div>

          {/* CHARTS ROW */}
          <div className="two-col">
            <div className="card">
              <div className="card-header">
                <h3>Budget vs Spent Comparison</h3>
              </div>
              <BarChart
                data={[
                  { label: 'Budget Limit', value: totalB, color: '#0284c7' },
                  { label: 'Amount Spent', value: totalS, color: '#ef4444' },
                  { label: 'Remaining', value: Math.max(0, remaining), color: '#10b981' },
                ]}
                height={220}
                formatValue={(v) => `₹${Number(v).toFixed(0)}`}
              />
            </div>

            <div className="card">
              <div className="card-header">
                <h3>Category Allocation ({MONTH_NAMES[selectedMonth - 1]})</h3>
              </div>
              <DonutChart
                data={categoryAllocationData}
                size={185}
                formatValue={(v) => `₹${Number(v).toFixed(0)}`}
              />
            </div>
          </div>

          {/* ACTIVE CATEGORY BUDGETS IN THIS MONTH */}
          <div className="card">
            <div className="card-header">
              <h3>Category Allocations for {MONTH_NAMES[selectedMonth - 1]} {selectedYear}</h3>
              <span className="muted">{monthBudgets.length} entries</span>
            </div>
            {monthBudgets.length === 0 ? (
              <p className="muted">No budgets configured covering this month.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Budget Limit</th>
                    <th>Spent</th>
                    <th>Remaining</th>
                    <th>Utilization</th>
                    <th>Timeline</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {monthBudgets.map((b) => {
                    const bAmt = Number(b.budgetAmount || 0);
                    const sAmt = Number(b.spentAmount || 0);
                    const rem = bAmt - sAmt;
                    const pct = bAmt > 0 ? (sAmt / bAmt) * 100 : 0;
                    const cname = categoryNameById[b.categoryId] || `Category #${b.categoryId}`;

                    return (
                      <tr key={b.budgetId}>
                        <td style={{ fontWeight: 600 }}>{cname}</td>
                        <td>₹{bAmt.toFixed(2)}</td>
                        <td>₹{sAmt.toFixed(2)}</td>
                        <td className={rem < 0 ? 'text-danger' : 'text-success'} style={{ fontWeight: 600 }}>
                          ₹{rem.toFixed(2)}
                        </td>
                        <td style={{ minWidth: '120px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                            <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>{pct.toFixed(0)}%</span>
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
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
