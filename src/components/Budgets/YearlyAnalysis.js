import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import api from '../../api';
import BarChart from '../Charts/BarChart';
import DonutChart from '../Charts/DonutChart';
import { downloadCSV, printFinancialStatement } from '../../utils/exportUtils';

export default function YearlyAnalysis() {
  const { year } = useParams();
  const navigate = useNavigate();
  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(Number(year) || now.getFullYear());
  const [data, setData] = useState(null);
  const [yearlyBudgets, setYearlyBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const targetYear = Number(year) || now.getFullYear();
    setSelectedYear(targetYear);
    let active = true;

    async function fetchYearly() {
      setLoading(true);
      setError('');
      try {
        const [analysisRes, allBudgetsRes, catRes] = await Promise.allSettled([
          api.get(`/budgets/analysis/yearly/${targetYear}`),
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
            const sy = new Date(b.startDate).getFullYear();
            const ey = new Date(b.endDate).getFullYear();
            return targetYear >= sy && targetYear <= ey;
          });
        }

        if (active) {
          setYearlyBudgets(relevantBudgets);

          if (analysisRes.status === 'fulfilled' && analysisRes.value.data) {
            setData(analysisRes.value.data);
          } else {
            const totalBudget = relevantBudgets.reduce((acc, b) => acc + Number(b.budgetAmount || 0), 0);
            const totalSpent = relevantBudgets.reduce((acc, b) => acc + Number(b.spentAmount || 0), 0);
            setData({
              year: targetYear,
              totalBudget,
              totalSpent,
              remaining: totalBudget - totalSpent,
            });
          }
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || err.message || 'Failed to load yearly analysis');
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchYearly();
    return () => {
      active = false;
    };
  }, [year]);

  const handleGo = (e) => {
    e.preventDefault();
    navigate(`/budgets/yearly/${selectedYear}`);
  };

  const categoryNameById = Object.fromEntries(
    categories.map((c) => [c.categoryId, c.name])
  );

  const totalB = Number(data?.totalBudget || 0);
  const totalS = Number(data?.totalSpent || 0);
  const remaining = Number(data?.remaining || 0);
  const utilization = totalB > 0 ? (totalS / totalB) * 100 : 0;
  const avgMonthlySpend = totalS / 12;
  const avgMonthlyBudget = totalB / 12;

  // Quarterly Breakdown
  const quarters = [
    { name: 'Q1 (Jan - Mar)', startM: 1, endM: 3 },
    { name: 'Q2 (Apr - Jun)', startM: 4, endM: 6 },
    { name: 'Q3 (Jul - Sep)', startM: 7, endM: 9 },
    { name: 'Q4 (Oct - Dec)', startM: 10, endM: 12 },
  ];

  const quarterlyData = quarters.map((q) => {
    // Filter budgets that overlap with this quarter in targetYear
    const qBudgets = yearlyBudgets.filter((b) => {
      const s = new Date(b.startDate);
      const e = new Date(b.endDate);
      const sy = s.getFullYear();
      const sm = s.getMonth() + 1;
      const ey = e.getFullYear();
      const em = e.getMonth() + 1;
      const overlaps =
        (selectedYear > sy || (selectedYear === sy && q.endM >= sm)) &&
        (selectedYear < ey || (selectedYear === ey && q.startM <= em));
      return overlaps;
    });

    const qBudget = qBudgets.reduce((acc, b) => acc + Number(b.budgetAmount || 0) / 4, 0);
    const qSpent = qBudgets.reduce((acc, b) => acc + Number(b.spentAmount || 0) / 4, 0);

    return {
      quarter: q.name,
      budget: qBudget,
      spent: qSpent,
    };
  });

  // Donut chart category data for the year
  const categoryAllocationData = Object.entries(
    yearlyBudgets.reduce((acc, b) => {
      const cname = categoryNameById[b.categoryId] || `Category #${b.categoryId}`;
      acc[cname] = (acc[cname] || 0) + Number(b.budgetAmount || 0);
      return acc;
    }, {})
  ).map(([label, value]) => ({ label, value }));

  const handleExportYearlyCSV = () => {
    const headers = [
      'Category',
      'Budget Limit (INR)',
      'Spent (INR)',
      'Remaining (INR)',
      'Utilization (%)',
      'Start Date',
      'End Date',
      'Status'
    ];
    const rows = yearlyBudgets.map((b) => {
      const bAmt = Number(b.budgetAmount || 0);
      const sAmt = Number(b.spentAmount || 0);
      const rem = bAmt - sAmt;
      const pct = bAmt > 0 ? (sAmt / bAmt) * 100 : 0;
      const cname = categoryNameById[b.categoryId] || `Category #${b.categoryId}`;
      return [
        cname,
        bAmt.toFixed(2),
        sAmt.toFixed(2),
        rem.toFixed(2),
        `${pct.toFixed(1)}%`,
        b.startDate || '',
        b.endDate || '',
        b.status || 'ACTIVE'
      ];
    });
    downloadCSV(`fynora_yearly_budget_analysis_${selectedYear}.csv`, headers, rows);
  };

  const handlePrintYearlyStatement = () => {
    const tableHeaders = ['Category', 'Budget (INR)', 'Spent (INR)', 'Remaining (INR)', 'Utilization', 'Period', 'Status'];
    const tableRows = yearlyBudgets.map((b) => {
      const bAmt = Number(b.budgetAmount || 0);
      const sAmt = Number(b.spentAmount || 0);
      const rem = bAmt - sAmt;
      const pct = bAmt > 0 ? (sAmt / bAmt) * 100 : 0;
      const cname = categoryNameById[b.categoryId] || `Category #${b.categoryId}`;
      return [
        cname,
        `₹${bAmt.toFixed(2)}`,
        `₹${sAmt.toFixed(2)}`,
        `₹${rem.toFixed(2)}`,
        `${pct.toFixed(1)}%`,
        `${b.startDate || ''} to ${b.endDate || ''}`,
        b.status || 'ACTIVE'
      ];
    });

    printFinancialStatement({
      title: `Fynora Fiscal Year ${selectedYear} Financial Statement`,
      subtitle: `Annual macro budget analysis and portfolio performance report`,
      metrics: [
        { label: 'Annual Budget Ceiling', value: `₹${totalB.toFixed(2)}` },
        { label: 'Total Capital Expensed', value: `₹${totalS.toFixed(2)}` },
        { label: 'Net Preserved Capital', value: `₹${remaining.toFixed(2)}` },
        { label: 'Annual Utilization', value: `${utilization.toFixed(1)}%` },
        { label: 'Active Portfolios', value: yearlyBudgets.length }
      ],
      tableHeaders,
      tableRows,
      footerNotes: `Generated by Fynora Corporate Financial Intelligence for Fiscal Year ${selectedYear}.`
    });
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Yearly Budget Intelligence ({selectedYear})</h1>
          <p className="muted">
            Annual macro analytics, quarterly distributions, and capital efficiency
          </p>
        </div>
        <div className="actions-row">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleExportYearlyCSV}
            title="Download CSV breakdown of yearly budgets"
          >
            📥 Export CSV
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handlePrintYearlyStatement}
            title="Export / Print PDF Statement"
          >
            🖨️ Export PDF
          </button>
          <Link to={`/budgets/monthly/${selectedYear}/1`} className="btn btn-secondary">
            View Monthly Analysis
          </Link>
          <Link to="/budgets" className="btn btn-secondary">
            Back to Budgets
          </Link>
        </div>
      </div>

      <form onSubmit={handleGo} className="filter-bar">
        <label style={{ fontSize: '0.88rem', fontWeight: 600, color: '#334155' }}>Select Fiscal Year:</label>
        <input
          type="number"
          value={selectedYear}
          onChange={(e) => setSelectedYear(Number(e.target.value))}
          min="2000"
          max="2100"
        />
        <button type="submit" className="btn btn-primary">Analyze Fiscal Year</button>
      </form>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <p className="muted">Computing annual fiscal analytics...</p>
      ) : data ? (
        <div className="stack-lg">
          {/* STAT CARDS */}
          <div className="stats-grid">
            <div className="stat-card">
              <span className="stat-label">Annual Budget</span>
              <strong className="stat-value">₹{totalB.toFixed(2)}</strong>
              <span className="stat-sub">~₹{avgMonthlyBudget.toFixed(2)} / month ceiling</span>
            </div>

            <div className="stat-card">
              <span className="stat-label">Total Expensed</span>
              <strong className="stat-value" style={{ color: '#0f172a' }}>
                ₹{totalS.toFixed(2)}
              </strong>
              <span className="stat-sub">~₹{avgMonthlySpend.toFixed(2)} / month burn</span>
            </div>

            <div className="stat-card">
              <span className="stat-label">Net Annual Savings</span>
              <strong
                className="stat-value"
                style={{ color: remaining < 0 ? '#dc2626' : '#16a34a' }}
              >
                ₹{remaining.toFixed(2)}
              </strong>
              <span className="stat-sub">
                {remaining < 0 ? 'Exceeded annual allocation' : 'Capital preserved'}
              </span>
            </div>

            <div className="stat-card">
              <span className="stat-label">Annual Utilization</span>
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
                  {utilization > 100 ? 'Exceeded' : utilization > 80 ? 'Heavy Burn' : 'Healthy'}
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

          {/* QUARTERLY BREAKDOWN CARDS */}
          <div className="card">
            <div className="card-header">
              <h3>Quarterly Fiscal Performance ({selectedYear})</h3>
              <span className="muted">Estimated Q1 - Q4 distribution</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginTop: '0.5rem' }}>
              {quarterlyData.map((q, idx) => {
                const qUtil = q.budget > 0 ? (q.spent / q.budget) * 100 : 0;
                return (
                  <div key={idx} style={{ padding: '0.85rem', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem', color: '#1e293b', marginBottom: '0.35rem' }}>
                      {q.quarter}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                      Allocated: <strong>₹{q.budget.toFixed(0)}</strong>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.15rem' }}>
                      Spent: <strong style={{ color: '#0f172a' }}>₹{q.spent.toFixed(0)}</strong>
                    </div>
                    <div className="progress-track" style={{ marginTop: '0.5rem' }}>
                      <div
                        className={`progress-fill ${
                          qUtil > 100 ? 'fill-danger' : qUtil > 80 ? 'fill-warning' : 'fill-safe'
                        }`}
                        style={{ width: `${Math.min(qUtil, 100)}%` }}
                      />
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.25rem', textAlign: 'right' }}>
                      {qUtil.toFixed(0)}% utilized
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* CHARTS ROW */}
          <div className="two-col">
            <div className="card">
              <div className="card-header">
                <h3>Annual Capital Allocation vs Spend</h3>
              </div>
              <BarChart
                data={[
                  { label: 'Annual Limit', value: totalB, color: '#0284c7' },
                  { label: 'Annual Spent', value: totalS, color: '#ef4444' },
                  { label: 'Net Remaining', value: Math.max(0, remaining), color: '#10b981' },
                ]}
                height={220}
                formatValue={(v) => `₹${Number(v).toFixed(0)}`}
              />
            </div>

            <div className="card">
              <div className="card-header">
                <h3>Category Share for {selectedYear}</h3>
              </div>
              <DonutChart
                data={categoryAllocationData}
                size={185}
                formatValue={(v) => `₹${Number(v).toFixed(0)}`}
              />
            </div>
          </div>

          {/* BUDGET ALLOCATIONS TABLE */}
          <div className="card">
            <div className="card-header">
              <h3>Active Budget Portfolios for {selectedYear}</h3>
              <span className="muted">{yearlyBudgets.length} allocations</span>
            </div>
            {yearlyBudgets.length === 0 ? (
              <p className="muted">No budgets configured for this year.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Budget Limit</th>
                    <th>Spent</th>
                    <th>Remaining</th>
                    <th>Utilization</th>
                    <th>Validity Period</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {yearlyBudgets.map((b) => {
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
