import React, { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';
import { AuthContext } from '../../auth/AuthContext';

export default function CategoryList() {
  const { isAdmin } = useContext(AuthContext);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    api.get('/categories')
      .then((res) => setCategories(res.data?.categories || []))
      .catch((err) =>
        setError(err.response?.data?.message || err.message || 'Failed to load categories')
      )
      .finally(() => setLoading(false));
  }, []);

  const handleDelete = async (categoryId) => {
    if (!window.confirm(`Delete category #${categoryId}?`)) return;
    try {
      await api.delete(`/categories/${categoryId}`);
      setCategories((prev) => prev.filter((c) => c.categoryId !== categoryId));
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to delete category');
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Categories</h1>
          <p className="muted">Spending categories shared across budgets and expenses</p>
        </div>
        {isAdmin && (
          <Link to="/categories/add" className="btn btn-primary">+ Add Category</Link>
        )}
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <p className="muted">Loading categories...</p>
      ) : categories.length === 0 ? (
        <div className="card">
          <p className="muted">No categories found.</p>
        </div>
      ) : (
        <div className="card">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Description</th>
                <th>Status</th>
                {isAdmin && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.categoryId}>
                  <td>{c.categoryId}</td>
                  <td>{c.name}</td>
                  <td>{c.description || '-'}</td>
                  <td><span className="badge">{c.status}</span></td>
                  {isAdmin && (
                    <td>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDelete(c.categoryId)}
                      >
                        Delete
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
