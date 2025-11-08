import React, { useEffect, useState } from 'react';
import api from '../../api';
import { useToast } from '../../components/Toast.jsx';
import Card, { CardHeader, CardTitle, CardContent } from '../../components/Card.jsx';
import StatCard from '../../components/StatCard.jsx';
import Table from '../../components/Table.jsx';
import Button from '../../components/Button.jsx';
import { Select } from '../../components/Input.jsx';
import LoadingSpinner from '../../components/LoadingSpinner.jsx';

export default function Reports() {
  const { addToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [reportType, setReportType] = useState('projects');
  const [projects, setProjects] = useState([]);
  const [timesheets, setTimesheets] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [users, setUsers] = useState([]);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      const [projectsRes, timesheetsRes, expensesRes, usersRes] = await Promise.all([
        api.get('/projects'),
        api.get('/timesheets'),
        api.get('/expenses'),
        api.get('/users'),
      ]);
      setProjects(projectsRes.data.projects || []);
      setTimesheets(timesheetsRes.data.timesheets || []);
      setExpenses(expensesRes.data.expenses || []);
      setUsers(usersRes.data.users || []);
    } catch (error) {
      addToast('Failed to load report data', 'error');
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  // Calculate statistics
  const totalHours = timesheets.reduce((sum, t) => sum + t.hours, 0);
  const billableHours = timesheets.filter(t => t.billable).reduce((sum, t) => sum + t.hours, 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amountCents, 0);
  const approvedExpenses = expenses.filter(e => e.status === 'APPROVED').reduce((sum, e) => sum + e.amountCents, 0);

  const projectColumns = [
    {
      header: 'Project',
      accessor: 'title',
      render: (row) => (
        <div>
          <div className="font-medium text-gray-900 dark:text-gray-100">{row.title}</div>
          {row.client && (
            <div className="text-sm text-gray-500 dark:text-gray-400">{row.client}</div>
          )}
        </div>
      ),
    },
    {
      header: 'Status',
      accessor: 'status',
    },
    {
      header: 'Budget',
      accessor: 'budgetCents',
      render: (row) => `₹${(row.budgetCents / 100).toFixed(2)}`,
    },
    {
      header: 'Manager',
      accessor: 'manager',
      render: (row) => row.manager?.name || 'N/A',
    },
    {
      header: 'Tasks',
      accessor: '_count',
      render: (row) => row._count?.tasks || 0,
    },
  ];

  const timesheetColumns = [
    {
      header: 'Date',
      accessor: 'date',
      render: (row) => new Date(row.date).toLocaleDateString(),
    },
    {
      header: 'User',
      accessor: 'userId',
      render: (row) => {
        const user = users.find(u => u.id === row.userId);
        return user?.name || 'N/A';
      },
    },
    {
      header: 'Hours',
      accessor: 'hours',
      render: (row) => `${row.hours}h`,
    },
    {
      header: 'Billable',
      accessor: 'billable',
      render: (row) => row.billable ? '✓' : '—',
    },
    {
      header: 'Status',
      accessor: 'status',
    },
  ];

  const expenseColumns = [
    {
      header: 'Date',
      accessor: 'createdAt',
      render: (row) => new Date(row.createdAt).toLocaleDateString(),
    },
    {
      header: 'User',
      accessor: 'userId',
      render: (row) => {
        const user = users.find(u => u.id === row.userId);
        return user?.name || 'N/A';
      },
    },
    {
      header: 'Description',
      accessor: 'description',
      render: (row) => row.description || 'N/A',
    },
    {
      header: 'Amount',
      accessor: 'amountCents',
      render: (row) => `₹${(row.amountCents / 100).toFixed(2)}`,
    },
    {
      header: 'Status',
      accessor: 'status',
    },
  ];

  const userColumns = [
    {
      header: 'Name',
      accessor: 'name',
      render: (row) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-sm font-medium">
            {row.name[0].toUpperCase()}
          </div>
          <div>
            <div className="font-medium text-gray-900 dark:text-gray-100">{row.name}</div>
            <div className="text-sm text-gray-500 dark:text-gray-400">{row.email}</div>
          </div>
        </div>
      ),
    },
    {
      header: 'Role',
      accessor: 'role',
    },
    {
      header: 'Hours Logged',
      render: (row) => {
        const userHours = timesheets
          .filter(t => t.userId === row.id)
          .reduce((sum, t) => sum + t.hours, 0);
        return `${userHours.toFixed(1)}h`;
      },
    },
    {
      header: 'Expenses',
      render: (row) => {
        const userExpenses = expenses
          .filter(e => e.user?.id === row.id)
          .reduce((sum, e) => sum + e.amountCents, 0);
        return `₹${(userExpenses / 100).toFixed(2)}`;
      },
    },
  ];

  function exportToCSV() {
    addToast('Export functionality coming soon', 'info');
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            Reports
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            View analytics and generate reports
          </p>
        </div>
        <Button onClick={exportToCSV}>
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          Export CSV
        </Button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Projects"
          value={projects.length}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
          }
          variant="purple"
        />
        <StatCard
          title="Total Hours"
          value={`${totalHours.toFixed(1)}h`}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
          variant="default"
        />
        <StatCard
          title="Billable Hours"
          value={`${billableHours.toFixed(1)}h`}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
          variant="success"
        />
        <StatCard
          title="Total Expenses"
          value={`₹${(totalExpenses / 100).toFixed(0)}`}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
          variant="warning"
        />
      </div>

      {/* Report Type Selector */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Detailed Reports</CardTitle>
            <Select
              value={reportType}
              onChange={(e) => setReportType(e.target.value)}
              className="w-48"
            >
              <option value="projects">Projects</option>
              <option value="timesheets">Timesheets</option>
              <option value="expenses">Expenses</option>
              <option value="users">Users</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {reportType === 'projects' && (
            <Table
              columns={projectColumns}
              data={projects}
              emptyMessage="No projects found"
            />
          )}
          {reportType === 'timesheets' && (
            <Table
              columns={timesheetColumns}
              data={timesheets}
              emptyMessage="No timesheets found"
            />
          )}
          {reportType === 'expenses' && (
            <Table
              columns={expenseColumns}
              data={expenses}
              emptyMessage="No expenses found"
            />
          )}
          {reportType === 'users' && (
            <Table
              columns={userColumns}
              data={users}
              emptyMessage="No users found"
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
