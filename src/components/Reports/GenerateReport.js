import React, { useContext, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';
import { AuthContext } from '../../auth/AuthContext';
import { downloadCSV, printFinancialStatement } from '../../utils/exportUtils';

const MONTH_NAMES = [
  'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER',
];

export default function GenerateReport() {
  const { user, isAdmin } = useContext(AuthContext);
  const ownUserId = user?.userId || 1;
  const now = new Date();

  const [scope, setScope] = useState(isAdmin ? 'user' : 'user');
  const [userId, setUserId] = useState(ownUserId);
  const [reportType, setReportType] = useState('monthly');
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleGenerate = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (isAdmin && scope === 'all') {
        const res = await api.get('/expenses');
        const expenses = res.data?.expenses || [];
        if (reportType === 'monthly') {
          const filtered = expenses.filter((exp) => {
            if (!exp.expenseDate) return false;
            const d = new Date(exp.expenseDate);
            return d.getFullYear() === Number(selectedYear) && (d.getMonth() + 1) === Number(selectedMonth);
          });
          const totalAmount = filtered.reduce((s, x) => s + Number(x.amount || 0), 0);
          const highestExpense = filtered.reduce((m, x) => Math.max(m, Number(x.amount || 0)), 0);
          setResult({
            scope: 'ALL_USERS',
            reportType: 'MONTHLY',
            month: MONTH_NAMES[Number(selectedMonth) - 1],
            year: Number(selectedYear),
            transactionCount: filtered.length,
            totalAmount,
            averageAmount: filtered.length ? totalAmount / filtered.length : 0,
            highestExpense,
            expenses: filtered,
          });
        } else {
          const totalAmount = expenses.reduce((s, x) => s + Number(x.amount || 0), 0);
          const highestExpense = expenses.reduce((m, x) => Math.max(m, Number(x.amount || 0)), 0);
          setResult({
            scope: 'ALL_USERS',
            reportType: reportType.toUpperCase(),
            transactionCount: expenses.length,
            totalAmount,
            averageAmount: expenses.length ? totalAmount / expenses.length : 0,
            highestExpense,
            expenses,
          });
        }
      } else {
        const targetId = isAdmin ? userId : ownUserId;
        let endpoint = `/reports/${reportType}/${targetId}`;
        if (reportType === 'monthly') {
          endpoint = `/reports/monthly/${targetId}/${selectedYear}/${selectedMonth}`;
        }
        try {
          const res = await api.get(endpoint);
          setResult(res.data);
        } catch {
          // Fallback if gateway or reportservice endpoint returns 404
          const expRes = await api.get(`/expenses/user/${targetId}`);
          const userExps = expRes.data?.expenses || [];
          const filtered = userExps.filter((exp) => {
            if (!exp.expenseDate) return false;
            const d = new Date(exp.expenseDate);
            return d.getFullYear() === Number(selectedYear) && (d.getMonth() + 1) === Number(selectedMonth);
          });
          const totalAmount = filtered.reduce((s, x) => s + Number(x.amount || 0), 0);
          setResult({
            userId: targetId,
            month: MONTH_NAMES[Number(selectedMonth) - 1],
            year: Number(selectedYear),
            totalAmount,
            transactionCount: filtered.length,
            expenses: filtered,
          });
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to generate report');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1>Generate Report</h1>
        <Link to="/reports" className="btn btn-secondary">Back to Reports</Link>
      </div>

      <div className="card form-card">
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleGenerate} className="form-stack">
          {isAdmin && (
            <label>
              Scope
              <select value={scope} onChange={(e) => setScope(e.target.value)}>
                <option value="user">Specific User Report</option>
                <option value="all">Entire Report (All Users)</option>
              </select>
            </label>
          )}

          {isAdmin && scope === 'user' && (
            <label>
              User ID
              <input
                type="number"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                min="1"
                required
              />
            </label>
          )}

          <label>
            Report Type
            <select value={reportType} onChange={(e) => setReportType(e.target.value)}>
              <option value="monthly">Monthly Report (Select Month &amp; Year)</option>
              <option value="yearly">Yearly Report</option>
              <option value="summary">All-Time Summary Report</option>
            </select>
          </label>

          {reportType === 'monthly' && (
            <div className="two-col">
              <label>
                Select Month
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
              </label>
              <label>
                Year
                <input
                  type="number"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  min="2000"
                  max="2100"
                  required
                />
              </label>
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Generating...' : 'Run Report'}
          </button>
        </form>
      </div>

      {result && (
        <div className="card" style={{ marginTop: '1rem' }}>
          <div className="card-header" style={{ flexWrap: 'wrap', gap: '0.65rem' }}>
            <h3>Report Statement &amp; Results</h3>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const expensesList = result.expenses || [];
                  const headers = [
                    { label: 'Expense ID', key: 'expenseId' },
                    { label: 'Date', key: 'expenseDate' },
                    { label: 'User ID', key: 'userId' },
                    { label: 'Category ID', key: 'categoryId' },
                    { label: 'Description', key: 'description' },
                    { label: 'Payment Method', key: 'paymentMethod' },
                    { label: 'Amount (₹)', key: 'amount' },
                  ];
                  downloadCSV(
                    `Fynora_Custom_Report_${reportType}_${selectedYear}.csv`,
                    headers,
                    expensesList.length > 0 ? expensesList : [{ message: 'Summary Report', ...result }]
                  );
                }}
              >
                📥 Download CSV
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const expensesList = result.expenses || [];
                  const metrics = [
                    { label: 'Total Amount', value: `₹${Number(result.totalAmount || 0).toFixed(2)}` },
                    { label: 'Transactions', value: result.transactionCount || expensesList.length },
                    { label: 'Highest Expense', value: `₹${Number(result.highestExpense || 0).toFixed(2)}` },
                  ];
                  const headers = ['ID', 'Date', 'User', 'Cat', 'Description', 'Method', 'Amount (₹)'];
                  const rows = expensesList.map((e) => [
                    `#${e.expenseId}`,
                    e.expenseDate,
                    `User #${e.userId}`,
                    `#${e.categoryId}`,
                    e.description || '-',
                    e.paymentMethod || 'UPI',
                    `₹${Number(e.amount).toFixed(2)}`,
                  ]);
                  printFinancialStatement({
                    title: `Custom ${reportType.toUpperCase()} Financial Statement`,
                    subtitle: `Generated for ${scope === 'all' ? 'Entire Organization' : `User #${userId}`} · Period: ${selectedYear}`,
                    metrics,
                    tableHeaders: headers,
                    tableRows: rows,
                  });
                }}
              >
                🖨️ Export PDF
              </button>
            </div>
          </div>
          <div className="stats-grid" style={{ marginBottom: '1rem' }}>
            <div className="stat-card">
              <span className="stat-label">Total Expensed</span>
              <strong className="stat-value">₹{Number(result.totalAmount || 0).toFixed(2)}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">Transactions Count</span>
              <strong className="stat-value">{result.transactionCount || 0}</strong>
            </div>
            <div className="stat-card">
              <span className="stat-label">Average Transaction</span>
              <strong className="stat-value">₹{Number(result.averageAmount || 0).toFixed(2)}</strong>
            </div>
          </div>
          {result.expenses && result.expenses.length > 0 && (
            <table className="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Date</th>
                  <th>User</th>
                  <th>Category</th>
                  <th>Description</th>
                  <th>Method</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {result.expenses.map((e) => (
                  <tr key={e.expenseId}>
                    <td>#{e.expenseId}</td>
                    <td>{e.expenseDate}</td>
                    <td>User #{e.userId}</td>
                    <td>#{e.categoryId}</td>
                    <td>{e.description || '-'}</td>
                    <td>{e.paymentMethod || '-'}</td>
                    <td style={{ fontWeight: 600 }}>₹{Number(e.amount).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
