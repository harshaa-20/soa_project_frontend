import React, { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';
import { AuthContext } from '../../auth/AuthContext';

export default function ExpenseList() {
  const { user, isAdmin } = useContext(AuthContext);
  const userId = user?.userId || 1;

  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [scope, setScope] = useState(isAdmin ? 'all' : 'user');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function loadData() {
      setLoading(true);
      setError('');
      try {
        let endpoint = scope === 'all' ? '/expenses' : `/expenses/user/${userId}`;
        if (categoryFilter !== 'ALL') {
          endpoint = `/expenses/category/${categoryFilter}`;
        }
        const [expRes, catRes] = await Promise.allSettled([
          api.get(endpoint),
          api.get('/categories'),
        ]);
        if (!active) return;
        if (expRes.status === 'fulfilled') {
          setExpenses(expRes.value.data?.expenses || []);
        } else {
          throw expRes.reason;
        }
        if (catRes.status === 'fulfilled') {
          setCategories(catRes.value.data?.categories || []);
        }
      } catch (err) {
        if (active) {
          setError(err.response?.data?.message || err.message || 'Failed to load expenses');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadData();
    return () => {
      active = false;
    };
  }, [scope, categoryFilter, userId]);

  const handleDelete = async (expenseId) => {
    if (!window.confirm(`Delete expense #${expenseId}?`)) return;
    try {
      await api.delete(`/expenses/${expenseId}`);
      setExpenses((prev) => prev.filter((e) => e.expenseId !== expenseId));
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to delete expense');
    }
  };

  const categoryNameById = Object.fromEntries(
    categories.map((c) => [c.categoryId, c.name])
  );

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Expenses</h1>
          <p className="muted">Review and manage recorded transactions</p>
        </div>
        <Link to="/expenses/add" className="btn btn-primary">+ Record Expense</Link>
      </div>

      <div className="filter-bar">
        {isAdmin && (
          <>
            <button
              type="button"
              className={`btn ${scope === 'all' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => {
                setCategoryFilter('ALL');
                setScope('all');
              }}
            >
              All Expenses
            </button>
            <button
              type="button"
              className={`btn ${scope === 'user' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => {
                setCategoryFilter('ALL');
                setScope('user');
              }}
            >
              My Expenses
            </button>
          </>
        )}

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
        >
          <option value="ALL">All Categories</option>
          {categories.map((c) => (
            <option key={c.categoryId} value={c.categoryId}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <p className="muted">Loading expenses...</p>
      ) : expenses.length === 0 ? (
        <div className="card">
          <p className="muted">No expenses found.</p>
        </div>
      ) : (
        <div className="card">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Date</th>
                <th>User</th>
                <th>Category</th>
                <th>Description</th>
                <th>Payment</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((e) => (
                <tr key={e.expenseId}>
                  <td>{e.expenseId}</td>
                  <td>{e.expenseDate}</td>
                  <td>{e.userId}</td>
                  <td>{categoryNameById[e.categoryId] || `#${e.categoryId}`}</td>
                  <td>{e.description || '-'}</td>
                  <td>{e.paymentMethod || '-'}</td>
                  <td>₹{Number(e.amount).toFixed(2)}</td>
                  <td><span className="badge">{e.status}</span></td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => handleDelete(e.expenseId)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
