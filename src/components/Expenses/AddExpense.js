import React, { useContext, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api';
import { AuthContext } from '../../auth/AuthContext';

export default function AddExpense() {
  const { user, isAdmin } = useContext(AuthContext);
  const navigate = useNavigate();

  const today = new Date().toISOString().slice(0, 10);
  const [userId, setUserId] = useState(user?.userId || 1);
  const [categoryId, setCategoryId] = useState('');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [expenseDate, setExpenseDate] = useState(today);
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [categories, setCategories] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const activeUserId = Number(isAdmin ? userId : (user?.userId || 1));

  useEffect(() => {
    let active = true;
    async function loadBudgetsAndCategories() {
      setLoadingData(true);
      setError('');
      try {
        const [catRes, budRes] = await Promise.allSettled([
          api.get('/categories'),
          api.get(`/budgets/user/${activeUserId}`),
        ]);

        if (!active) return;

        const allCats = catRes.status === 'fulfilled' ? catRes.value.data?.categories || [] : [];
        const allBuds = budRes.status === 'fulfilled' ? budRes.value.data?.budgets || [] : [];

        setCategories(allCats);
        setBudgets(allBuds);

        // Filter categories that have an active budget
        const activeBudgetCategories = allCats.filter((c) =>
          allBuds.some((b) => Number(b.categoryId) === Number(c.categoryId) && b.status === 'ACTIVE')
        );

        if (activeBudgetCategories.length > 0) {
          setCategoryId(String(activeBudgetCategories[0].categoryId));
        } else {
          setCategoryId('');
        }
      } catch (err) {
        if (active) {
          setError('Failed to fetch budgets or categories');
        }
      } finally {
        if (active) setLoadingData(false);
      }
    }

    loadBudgetsAndCategories();
    return () => {
      active = false;
    };
  }, [activeUserId]);

  const activeBudgets = budgets.filter((b) => b.status === 'ACTIVE');
  const availableCategories = categories.filter((c) =>
    activeBudgets.some((b) => Number(b.categoryId) === Number(c.categoryId))
  );

  const selectedBudget = activeBudgets.find(
    (b) => Number(b.categoryId) === Number(categoryId)
  );

  const budgetAmount = Number(selectedBudget?.budgetAmount || 0);
  const spentAmount = Number(selectedBudget?.spentAmount || 0);
  const remainingBudget = Math.max(0, budgetAmount - spentAmount);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!selectedBudget) {
      setError('You can only record expenses for available active budgets. No budget selected.');
      return;
    }

    const expAmt = Number(amount);
    if (expAmt <= 0) {
      setError('Please enter a valid expense amount greater than 0.');
      return;
    }

    if (expAmt > remainingBudget) {
      setError(
        `Expense amount (₹${expAmt.toFixed(2)}) exceeds the remaining budget limit of ₹${remainingBudget.toFixed(2)} for this category.`
      );
      return;
    }

    setLoading(true);
    try {
      await api.post('/expenses', {
        userId: activeUserId,
        categoryId: Number(categoryId),
        amount: expAmt,
        description: description.trim(),
        expenseDate,
        paymentMethod,
      });
      navigate('/expenses');
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to record expense');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <h1>Record Expense</h1>
        <Link to="/expenses" className="btn btn-secondary">Back to Expenses</Link>
      </div>

      <div className="card form-card">
        {error && <div className="alert alert-error">{error}</div>}

        {!loadingData && activeBudgets.length === 0 && (
          <div className="alert alert-warning">
            <strong>No active budgets available!</strong>
            <p style={{ margin: '0.25rem 0 0' }}>
              Expenses can only be recorded for categories with an active budget. Please contact an administrator to allocate a budget for your account first.
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="form-stack">
          {isAdmin ? (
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
          ) : (
            <div
              style={{
                padding: '0.6rem 0.8rem',
                background: '#f8fafc',
                borderRadius: '6px',
                border: '1px solid #e2e8f0',
                fontSize: '0.9rem',
                color: '#334155',
              }}
            >
              Recording expense for:{' '}
              <strong style={{ color: '#0f172a' }}>{user?.username || 'You'}</strong>{' '}
              <span className="muted">(User ID: #{user?.userId || 1})</span>
            </div>
          )}

          <label>
            Category (Available Budgets Only)
            {availableCategories.length > 0 ? (
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                required
              >
                {availableCategories.map((c) => {
                  const b = activeBudgets.find((bg) => Number(bg.categoryId) === Number(c.categoryId));
                  const rem = b ? Math.max(0, Number(b.budgetAmount || 0) - Number(b.spentAmount || 0)) : 0;
                  return (
                    <option key={c.categoryId} value={c.categoryId}>
                      {c.name} — Rem: ₹{rem.toFixed(0)} (Budget: ₹{Number(b?.budgetAmount || 0).toFixed(0)})
                    </option>
                  );
                })}
              </select>
            ) : (
              <select disabled>
                <option>No available budgets for categories</option>
              </select>
            )}
          </label>

          {/* Selected Budget Details Box */}
          {selectedBudget && (
            <div
              style={{
                padding: '0.75rem 1rem',
                background: '#f0fdf4',
                border: '1px solid #bbf7d0',
                borderRadius: '8px',
                fontSize: '0.88rem',
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '0.5rem',
                textAlign: 'center',
              }}
            >
              <div>
                <span style={{ color: '#166534', fontSize: '0.75rem', textTransform: 'uppercase' }}>Budget Limit</span>
                <div style={{ fontWeight: 'bold', color: '#14532d', fontSize: '1rem' }}>
                  ₹{budgetAmount.toFixed(2)}
                </div>
              </div>
              <div>
                <span style={{ color: '#166534', fontSize: '0.75rem', textTransform: 'uppercase' }}>Spent So Far</span>
                <div style={{ fontWeight: 'bold', color: '#b91c1c', fontSize: '1rem' }}>
                  ₹{spentAmount.toFixed(2)}
                </div>
              </div>
              <div>
                <span style={{ color: '#166534', fontSize: '0.75rem', textTransform: 'uppercase' }}>Remaining</span>
                <div style={{ fontWeight: 'bold', color: '#15803d', fontSize: '1rem' }}>
                  ₹{remainingBudget.toFixed(2)}
                </div>
              </div>
            </div>
          )}

          <div className="two-col">
            <label>
              Amount (₹)
              <input
                type="number"
                step="0.01"
                min="0.01"
                max={remainingBudget > 0 ? remainingBudget : undefined}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={remainingBudget > 0 ? `Max ₹${remainingBudget.toFixed(2)}` : 'e.g. 450'}
                disabled={activeBudgets.length === 0}
                required
              />
            </label>
            <label>
              Expense Date
              <input
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                required
              />
            </label>
          </div>

          <div>
            <label>
              Payment Method
              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                <option value="UPI">UPI</option>
                <option value="CARD">CARD</option>
                <option value="CASH">CASH</option>
                <option value="NET_BANKING">NET_BANKING</option>
              </select>
            </label>
          </div>

          <label>
            Description
            <textarea
              rows="2"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Expense notes"
            />
          </label>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading || activeBudgets.length === 0}
          >
            {loading ? 'Saving...' : 'Save Expense'}
          </button>
        </form>
      </div>
    </div>
  );
}
