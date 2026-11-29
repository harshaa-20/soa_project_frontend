import React, { useContext } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, AuthContext } from './auth/AuthContext';
import Layout from './components/Layout';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import BudgetList from './components/Budgets/BudgetList';
import AddBudget from './components/Budgets/AddBudget';
import YearlyAnalysis from './components/Budgets/YearlyAnalysis';
import MonthlyAnalysis from './components/Budgets/MonthlyAnalysis';
import CategoryList from './components/Categories/CategoryList';
import AddCategory from './components/Categories/AddCategory';
import ExpenseList from './components/Expenses/ExpenseList';
import AddExpense from './components/Expenses/AddExpense';
import ReportList from './components/Reports/ReportList';
import GenerateReport from './components/Reports/GenerateReport';

function ProtectedRoute({ children }) {
  const { isAuthenticated } = useContext(AuthContext);
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function AdminRoute({ children }) {
  const { isAdmin } = useContext(AuthContext);
  if (!isAdmin) {
    return <Navigate to="/budgets" replace />;
  }
  return children;
}

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route path="/" element={<Dashboard />} />
          <Route path="/budgets" element={<BudgetList />} />
          <Route
            path="/budgets/add"
            element={
              <AdminRoute>
                <AddBudget />
              </AdminRoute>
            }
          />
          <Route path="/budgets/yearly/:year" element={<YearlyAnalysis />} />
          <Route path="/budgets/monthly/:year/:month" element={<MonthlyAnalysis />} />
          <Route path="/categories" element={<CategoryList />} />
          <Route path="/categories/add" element={<AddCategory />} />
          <Route path="/expenses" element={<ExpenseList />} />
          <Route path="/expenses/add" element={<AddExpense />} />
          <Route path="/reports" element={<ReportList />} />
          <Route path="/reports/generate" element={<GenerateReport />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}

export default App;
