import React, { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';
import { AuthContext } from '../../auth/AuthContext';
import DonutChart from '../Charts/DonutChart';
import BarChart from '../Charts/BarChart';
import TrendChart from '../Charts/TrendChart';
import { downloadCSV, printFinancialStatement } from '../../utils/exportUtils';

const MONTH_NAMES = [
  'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER',
];

function computeEntireReport(expenses, selectedYear, selectedMonth) {
  let totalAmount = 0;
  let highestExpense = 0;
  let monthlyTotal = 0;
  let monthlyCount = 0;
  let yearlyTotal = 0;
  let yearlyCount = 0;

  const categoryWiseAmount = {};
  const monthlyAmount = {};
  const userWiseMap = {};

  expenses.forEach((exp) => {
    const amt = Number(exp.amount || 0);
    totalAmount += amt;
    if (amt > highestExpense) highestExpense = amt;

    const uid = exp.userId ?? 'Unknown';
    if (!userWiseMap[uid]) {
      userWiseMap[uid] = { userId: uid, totalAmount: 0, transactionCount: 0 };
    }
    userWiseMap[uid].totalAmount += amt;
    userWiseMap[uid].transactionCount += 1;

    if (exp.expenseDate) {
      const d = new Date(exp.expenseDate);
      const y = d.getFullYear();
      const m = d.getMonth() + 1;

      if (y === selectedYear) {
        yearlyTotal += amt;
        yearlyCount += 1;
        const mName = MONTH_NAMES[d.getMonth()] || String(m);
        monthlyAmount[mName] = (monthlyAmount[mName] || 0) + amt;

        if (m === selectedMonth) {
          monthlyTotal += amt;
          monthlyCount += 1;
          const cid = exp.categoryId ?? 'Unknown';
          categoryWiseAmount[cid] = (categoryWiseAmount[cid] || 0) + amt;
        }
      }
    }
  });

  const transactionCount = expenses.length;
  return {
    summary: {
      totalAmount,
      transactionCount,
      averageAmount: transactionCount > 0 ? totalAmount / transactionCount : 0,
      highestExpense,
    },
    monthly: {
      month: MONTH_NAMES[selectedMonth - 1] || String(selectedMonth),
      year: selectedYear,
      totalAmount: monthlyTotal,
      transactionCount: monthlyCount,
      categoryWiseAmount,
    },
    yearly: {
      year: selectedYear,
      totalAmount: yearlyTotal,
      transactionCount: yearlyCount,
      monthlyAmount,
    },
    userBreakdown: Object.values(userWiseMap).sort((a, b) => Number(a.userId) - Number(b.userId)),
  };
}

export default function ReportList() {
  const { user, isAdmin } = useContext(AuthContext);
  const ownUserId = user?.userId || 1;

  const now = new Date();
  const [scope, setScope] = useState(isAdmin ? 'all' : 'user');
  const [targetUserId, setTargetUserId] = useState(ownUserId);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);

  const [summary, setSummary] = useState(null);
  const [monthly, setMonthly] = useState(null);
  const [yearly, setYearly] = useState(null);
  const [userBreakdown, setUserBreakdown] = useState([]);
  const [allExpenses, setAllExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMonth, setLoadingMonth] = useState(false);
  const [error, setError] = useState('');

  const loadUserReports = async (uid, yr = selectedYear, mo = selectedMonth) => {
    setLoading(true);
    setError('');
    try {
      const [sumRes, yrRes, catRes] = await Promise.all([
        api.get(`/reports/summary/${uid}`),
        api.get(`/reports/yearly/${uid}`),
        api.get('/categories').catch(() => ({ data: { categories: [] } })),
      ]);
      setSummary(sumRes.data);
      setYearly(yrRes.data);
      if (catRes.data?.categories) setCategories(catRes.data.categories);
      setUserBreakdown([]);

      // Fetch specified month
      await fetchUserMonthly(uid, yr, mo);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  };

  const fetchUserMonthly = async (uid, yr, mo) => {
    setLoadingMonth(true);
    try {
      // Try specific year/month endpoint first
      const monRes = await api.get(`/reports/monthly/${uid}/${yr}/${mo}`);
      setMonthly(monRes.data);
    } catch {
      try {
        // Fallback: fetch user's expenses and compute for specified month
        const expRes = await api.get(`/expenses/user/${uid}`);
        const userExps = expRes.data?.expenses || [];
        const computed = computeEntireReport(userExps, Number(yr), Number(mo));
        setMonthly(computed.monthly);
      } catch (err2) {
        // Fallback 2: default endpoint
        try {
          const defRes = await api.get(`/reports/monthly/${uid}`);
          setMonthly(defRes.data);
        } catch {
          setMonthly(null);
        }
      }
    } finally {
      setLoadingMonth(false);
    }
  };

  const loadEntireReport = async (yr = selectedYear, mo = selectedMonth) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/expenses');
      const expenses = res.data?.expenses || [];
      setAllExpenses(expenses);
      const computed = computeEntireReport(expenses, Number(yr), Number(mo));
      setSummary(computed.summary);
      setMonthly(computed.monthly);
      setYearly(computed.yearly);
      setUserBreakdown(computed.userBreakdown);
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to load entire report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isAdmin) {
      setScope('user');
      loadUserReports(ownUserId, selectedYear, selectedMonth);
    } else if (scope === 'all') {
      loadEntireReport(selectedYear, selectedMonth);
    } else {
      loadUserReports(targetUserId, selectedYear, selectedMonth);
    }
  }, [isAdmin, ownUserId, scope]);

  const handleUserSearch = (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    setScope('user');
    loadUserReports(targetUserId, selectedYear, selectedMonth);
  };

  const handleMonthYearChange = (newYear, newMonth) => {
    const yr = Number(newYear);
    const mo = Number(newMonth);
    setSelectedYear(yr);
    setSelectedMonth(mo);

    if (isAdmin && scope === 'all') {
      if (allExpenses.length > 0) {
        const computed = computeEntireReport(allExpenses, yr, mo);
        setMonthly(computed.monthly);
      } else {
        loadEntireReport(yr, mo);
      }
    } else {
      const uid = isAdmin ? targetUserId : ownUserId;
      fetchUserMonthly(uid, yr, mo);
    }
  };

  const categoryNameById = Object.fromEntries(
    categories.map((c) => [c.categoryId, c.name])
  );

  const monthlyChartData = monthly
    ? Object.entries(monthly.categoryWiseAmount || {}).map(([catId, amt]) => ({
        label: categoryNameById[catId] || `Category #${catId}`,
        value: Number(amt || 0),
      }))
    : [];

  const yearlyChartData = yearly
    ? MONTH_NAMES.map((name) => ({
        label: name,
        value: Number(yearly.monthlyAmount?.[name] || 0),
      }))
    : [];

  const userChartData = userBreakdown.map((u) => ({
    label: `User #${u.userId}`,
    value: Number(u.totalAmount || 0),
  }));

  const handleDownloadCSV = () => {
    const filename = `Fynora_Report_${scope === 'all' ? 'All_Users' : `User_${targetUserId}`}_${selectedYear}_${selectedMonth}.csv`;
    const headers = [
      { label: 'Expense ID', key: 'expenseId' },
      { label: 'Date', key: 'expenseDate' },
      { label: 'User ID', key: 'userId' },
      { label: 'Category', key: 'categoryName' },
      { label: 'Description', key: 'description' },
      { label: 'Payment Method', key: 'paymentMethod' },
      { label: 'Amount (₹)', key: 'amount' },
      { label: 'Status', key: 'status' },
    ];
    const rows = allExpenses.map((e) => ({
      ...e,
      categoryName: categoryNameById[e.categoryId] || `Category #${e.categoryId}`,
    }));
    downloadCSV(filename, headers, rows);
  };

  const handlePrintStatement = () => {
    const metrics = [
      { label: 'All-Time Total', value: `₹${Number(summary?.totalAmount || 0).toFixed(2)}` },
      { label: 'Transactions', value: summary?.transactionCount || allExpenses.length },
      { label: 'Highest Expense', value: `₹${Number(summary?.highestExpense || 0).toFixed(2)}` },
      { label: 'Monthly Total', value: `₹${Number(monthly?.totalAmount || 0).toFixed(2)}`, sub: `${MONTH_NAMES[selectedMonth - 1]} ${selectedYear}` },
    ];
    const headers = ['ID', 'Date', 'User', 'Category', 'Description', 'Method', 'Amount (₹)'];
    const rows = allExpenses.slice(0, 100).map((e) => [
      `#${e.expenseId}`,
      e.expenseDate,
      `User #${e.userId}`,
      categoryNameById[e.categoryId] || `Category #${e.categoryId}`,
      e.description || '-',
      e.paymentMethod || 'UPI',
      `₹${Number(e.amount).toFixed(2)}`,
    ]);
    printFinancialStatement({
      title: scope === 'all' ? `Company Financial Statement (${selectedYear})` : `User Financial Statement - User #${targetUserId}`,
      subtitle: `Billing Cycle: ${MONTH_NAMES[selectedMonth - 1]} ${selectedYear} · Total Recorded Expenses: ₹${Number(summary?.totalAmount || 0).toFixed(2)}`,
      metrics,
      tableHeaders: headers,
      tableRows: rows,
    });
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Financial Reports</h1>
          <p className="muted">
            {isAdmin
              ? scope === 'all'
                ? 'Viewing entire system report across all users'
                : `Viewing report for User ID #${targetUserId}`
              : `Your personal expense reports (User ID #${ownUserId})`}
          </p>
        </div>
        <div className="actions-row">
          <button type="button" className="btn btn-secondary" onClick={handleDownloadCSV} title="Download Report as CSV">
            📥 Download CSV
          </button>
          <button type="button" className="btn btn-secondary" onClick={handlePrintStatement} title="Print or Save as PDF">
            🖨️ Export PDF
          </button>
          <Link to="/reports/generate" className="btn btn-primary">+ Custom Report</Link>
        </div>
      </div>

      {isAdmin && (
        <div className="filter-bar">
          <button
            type="button"
            className={`btn ${scope === 'all' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setScope('all')}
          >
            Entire Report (All Users)
          </button>
          <form onSubmit={handleUserSearch} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <input
              type="number"
              value={targetUserId}
              onChange={(e) => setTargetUserId(e.target.value)}
              min="1"
              placeholder="Enter User ID"
              required
            />
            <button
              type="submit"
              className={`btn ${scope === 'user' ? 'btn-primary' : 'btn-secondary'}`}
            >
              View User Report
            </button>
          </form>
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <p className="muted">Loading reports...</p>
      ) : (
        <div className="stack-lg">
          {summary && (
            <div className="stats-grid">
              <div className="stat-card">
                <span className="stat-label">All-Time Total</span>
                <strong className="stat-value">₹{Number(summary.totalAmount || 0).toFixed(2)}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">Transactions</span>
                <strong className="stat-value">{summary.transactionCount || 0}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">Average Expense</span>
                <strong className="stat-value">₹{Number(summary.averageAmount || 0).toFixed(2)}</strong>
              </div>
              <div className="stat-card">
                <span className="stat-label">Highest Expense</span>
                <strong className="stat-value">₹{Number(summary.highestExpense || 0).toFixed(2)}</strong>
              </div>
            </div>
          )}

          {isAdmin && scope === 'all' && userBreakdown.length > 0 && (
            <div className="card">
              <h3>Per-User Spending Overview</h3>
              <div style={{ marginBottom: '1.25rem' }}>
                <BarChart
                  data={userChartData}
                  height={190}
                  formatValue={(v) => `₹${Number(v).toFixed(0)}`}
                />
              </div>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>User ID</th>
                    <th>Transactions</th>
                    <th>Total Amount</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {userBreakdown.map((u) => (
                    <tr key={u.userId}>
                      <td>User #{u.userId}</td>
                      <td>{u.transactionCount}</td>
                      <td>₹{Number(u.totalAmount).toFixed(2)}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            setTargetUserId(u.userId);
                            setScope('user');
                            loadUserReports(u.userId, selectedYear, selectedMonth);
                          }}
                        >
                          View User Report
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="two-col">
            <div className="card">
              <div className="card-header" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
                <h3 style={{ margin: 0 }}>Monthly Breakdown</h3>
                <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                  <select
                    value={selectedMonth}
                    onChange={(e) => handleMonthYearChange(selectedYear, e.target.value)}
                    style={{ padding: '0.3rem 0.5rem' }}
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
                    onChange={(e) => handleMonthYearChange(e.target.value, selectedMonth)}
                    style={{ width: '80px', padding: '0.3rem 0.5rem' }}
                    min="2000"
                    max="2100"
                  />
                </div>
              </div>

              {loadingMonth ? (
                <p className="muted">Updating monthly data...</p>
              ) : monthly ? (
                <>
                  <p className="muted">
                    Period: <strong>{monthly.month} {monthly.year}</strong> &middot; Total: ₹{Number(monthly.totalAmount || 0).toFixed(2)} &middot;{' '}
                    {monthly.transactionCount || 0} transactions
                  </p>
                  {Object.keys(monthly.categoryWiseAmount || {}).length === 0 ? (
                    <p className="muted" style={{ marginTop: '1rem' }}>No expenses recorded for {monthly.month} {monthly.year}.</p>
                  ) : (
                    <>
                      <div style={{ margin: '1rem 0' }}>
                        <DonutChart
                          data={monthlyChartData}
                          size={180}
                          formatValue={(v) => `₹${Number(v).toFixed(0)}`}
                        />
                      </div>
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Category</th>
                            <th>Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {monthlyChartData.map((d, idx) => (
                            <tr key={idx}>
                              <td>{d.label}</td>
                              <td>₹{Number(d.value).toFixed(2)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </>
                  )}
                </>
              ) : (
                <p className="muted">No data available for this month.</p>
              )}
            </div>

            {yearly && (
              <div className="card">
                <h3>Yearly Breakdown ({yearly.year})</h3>
                <p className="muted">
                  Total: ₹{Number(yearly.totalAmount || 0).toFixed(2)} &middot;{' '}
                  {yearly.transactionCount || 0} transactions
                </p>
                <div style={{ margin: '1rem 0' }}>
                  <TrendChart
                    data={yearlyChartData}
                    height={180}
                    formatValue={(v) => `₹${Number(v).toFixed(0)}`}
                  />
                </div>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Month</th>
                      <th>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(yearly.monthlyAmount || {}).map(([m, amt]) => (
                      <tr key={m}>
                        <td>{m}</td>
                        <td>₹{Number(amt).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
