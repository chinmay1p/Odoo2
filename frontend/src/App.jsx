import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext.jsx';
import { NotificationProvider } from './contexts/NotificationContext.jsx';
import { ToastProvider } from './components/Toast.jsx';
import { PageLoader } from './components/LoadingSpinner.jsx';
import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import ManagerDashboard from './pages/manager/Dashboard.jsx';
import EmployeeDashboard from './pages/employee/Dashboard.jsx';
import SalesDashboard from './pages/sales/Dashboard.jsx';
import AdminDashboard from './pages/admin/Dashboard.jsx';
import ProjectList from './pages/projects/ProjectList.jsx';
import TaskBoard from './pages/tasks/TaskBoard.jsx';
import Timesheets from './pages/timesheets/Timesheets.jsx';
import Expenses from './pages/expenses/Expenses.jsx';
import Financials from './pages/financials/Financials.jsx';
import Users from './pages/users/Users.jsx';
import Reports from './pages/reports/Reports.jsx';
import Profile from './pages/Profile.jsx';
import Layout from './layouts/Layout.jsx';

function Protected({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login" />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <NotificationProvider>
        <ToastProvider>
          <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route
            path="/dashboard"
            element={
              <Protected>
                <Layout />
              </Protected>
            }
          >
            <Route index element={<HomeRouter />} />
            <Route path="projects" element={<ProjectList />} />
            <Route path="tasks" element={<Navigate to="/dashboard/projects" />} />
            <Route path="tasks/:projectId" element={<TaskBoard />} />
            <Route path="timesheets" element={<Timesheets />} />
            <Route path="expenses" element={<Expenses />} />
            <Route path="financials" element={<Protected roles={["ADMIN", "MANAGER", "SALES"]}><Financials /></Protected>} />
            <Route path="users" element={<Protected roles={["ADMIN"]}><Users /></Protected>} />
            <Route path="reports" element={<Protected roles={["ADMIN", "MANAGER"]}><Reports /></Protected>} />
            <Route path="profile" element={<Profile />} />
            <Route path="manager" element={<Protected roles={["ADMIN", "MANAGER"]}><ManagerDashboard /></Protected>} />
            <Route path="employee" element={<Protected roles={["MEMBER", "MANAGER", "ADMIN"]}><EmployeeDashboard /></Protected>} />
            <Route path="sales" element={<Protected roles={["SALES", "ADMIN", "MANAGER"]}><SalesDashboard /></Protected>} />
            <Route path="admin" element={<Protected roles={["ADMIN"]}><AdminDashboard /></Protected>} />
          </Route>
        </Routes>
        </ToastProvider>
      </NotificationProvider>
    </AuthProvider>
  );
}

function HomeRouter() {
  const { user } = useAuth();
  if (!user) return null;
  if (user.role === 'ADMIN') return <Navigate to="/dashboard/admin" />;
  if (user.role === 'MANAGER') return <Navigate to="/dashboard/manager" />;
  if (user.role === 'SALES') return <Navigate to="/dashboard/sales" />;
  return <Navigate to="/dashboard/employee" />;
}
