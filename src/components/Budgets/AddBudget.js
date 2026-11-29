import React, { useContext, useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../../api';
import { AuthContext } from '../../auth/AuthContext';

export default function AddBudget() {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  const today = new Date().toISOString().slice(0, 10);
  const [userId, setUserId] = useState(user?.userId || 1);
  const [categoryId, setCategoryId] = useState('');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [spentAmount, setSpentAmount] = useState('0');
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [status, setStatus] = useState('ACTIVE');
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/categories')
      .then((res) => {
        const list = res.data?.categories || [];
        setCategories(list);
        if (list.length > 0 && !categoryId) {
          setCategoryId(String(list[0].categoryId));
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.post('/budgets', {
        userId: Number(userId),
        categoryId: Number(categoryId),
        budgetAmount: Number(budgetAmount),
        spentAmount: Number(spentAmount || 0),
        startDate,
        endDate,
        status,
      });
      navigate('/budgets');
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to create budget');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1>Add Budget</h1>
        <Link to="/budgets" className="btn btn-secondary">Back to Budgets</Link>
      </div>

      <div className="card form-card">
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit} className="form-stack">
          <label>
            User ID
            <input
              type="number"
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              required
            />
          </label>

          <label>
            Category
            {categories.length > 0 ? (
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                required
              >
                {categories.map((c) => (
                  <option key={c.categoryId} value={c.categoryId}>
                    {c.name} (#{c.categoryId})
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="number"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                placeholder="Category ID"
                required
              />
            )}
          </label>

          <label>
            Budget Amount
            <input
              type="number"
              step="0.01"
              min="0.01"
              value={budgetAmount}
              onChange={(e) => setBudgetAmount(e.target.value)}
              placeholder="e.g. 5000"
              required
            />
          </label>

          <label>
            Initial Spent Amount
            <input
              type="number"
              step="0.01"
              min="0"
              value={spentAmount}
              onChange={(e) => setSpentAmount(e.target.value)}
            />
          </label>

          <div className="two-col">
            <label>
              Start Date
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </label>
            <label>
              End Date
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </label>
          </div>

          <label>
            Status
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="ACTIVE">ACTIVE</option>
              <option value="INACTIVE">INACTIVE</option>
            </select>
          </label>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Saving...' : 'Create Budget'}
          </button>
        </form>
      </div>
    </div>
  );
}
