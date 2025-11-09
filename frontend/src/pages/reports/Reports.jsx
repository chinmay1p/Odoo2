import React, { useEffect, useState } from 'react';
import api from '../../api';
import { useToast } from '../../components/Toast.jsx';
import {
  exportProjectsToCSV,
  exportTimesheetsToCSV,
  exportExpensesToCSV,
  exportToCSV
} from '../../utils/export.js';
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

  // Filters
  const [projectFilters, setProjectFilters] = useState({
    status: 'ALL',
    startDate: '',
    endDate: ''
  });
  const [timesheetFilters, setTimesheetFilters] = useState({
    billable: 'ALL',
    status: 'ALL',
    startDate: '',
    endDate: ''
  });
  const [expenseFilters, setExpenseFilters] = useState({
    status: 'ALL',
    startDate: '',
    endDate: ''
  });
  const [userFilters, setUserFilters] = useState({
    role: 'ALL'
  });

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

  // Filter projects
  const filteredProjects = projects.filter(project => {
    if (projectFilters.status !== 'ALL' && project.status !== projectFilters.status) return false;
    if (projectFilters.startDate && new Date(project.createdAt) < new Date(projectFilters.startDate)) return false;
    if (projectFilters.endDate && new Date(project.createdAt) > new Date(projectFilters.endDate)) return false;
    return true;
  });

  // Filter timesheets
  const filteredTimesheets = timesheets.filter(timesheet => {
    if (timesheetFilters.billable !== 'ALL' && timesheet.billable !== (timesheetFilters.billable === 'true')) return false;
    if (timesheetFilters.status !== 'ALL' && timesheet.status !== timesheetFilters.status) return false;
    if (timesheetFilters.startDate && new Date(timesheet.date) < new Date(timesheetFilters.startDate)) return false;
    if (timesheetFilters.endDate && new Date(timesheet.date) > new Date(timesheetFilters.endDate)) return false;
    return true;
  });

  // Filter expenses
  const filteredExpenses = expenses.filter(expense => {
    if (expenseFilters.status !== 'ALL' && expense.status !== expenseFilters.status) return false;
    if (expenseFilters.startDate && new Date(expense.createdAt) < new Date(expenseFilters.startDate)) return false;
    if (expenseFilters.endDate && new Date(expense.createdAt) > new Date(expenseFilters.endDate)) return false;
    return true;
  });

  // Filter users
  const filteredUsers = users.filter(user => {
    if (userFilters.role !== 'ALL' && user.role !== userFilters.role) return false;
    return true;
  });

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
          .filter(e => e.userId === row.id)
          .reduce((sum, e) => sum + e.amountCents, 0);
        return `₹${(userExpenses / 100).toFixed(2)}`;
      },
    },
  ];

  function exportReportToCSV() {
    try {
      const date = new Date().toISOString().split('T')[0];

      switch (reportType) {
        case 'projects':
          exportProjectsToCSV(filteredProjects, `projects-report-${date}.csv`);
          addToast('Projects report exported successfully!', 'success');
          break;

        case 'timesheets':
          exportTimesheetsToCSV(filteredTimesheets, `timesheets-report-${date}.csv`);
          addToast('Timesheets report exported successfully!', 'success');
          break;

        case 'expenses':
          exportExpensesToCSV(filteredExpenses, `expenses-report-${date}.csv`);
          addToast('Expenses report exported successfully!', 'success');
          break;

        case 'users':
          const userColumns = [
            { header: 'Name', accessor: 'name' },
            { header: 'Email', accessor: 'email' },
            { header: 'Role', accessor: 'role' },
            {
              header: 'Total Hours',
              accessor: (row) => {
                const userTimesheets = timesheets.filter(t => t.userId === row.id);
                return userTimesheets.reduce((sum, t) => sum + t.hours, 0).toFixed(2);
              }
            },
            {
              header: 'Total Expenses',
              accessor: (row) => {
                const userExpenses = expenses.filter(e => e.userId === row.id);
                const total = userExpenses.reduce((sum, e) => sum + e.amountCents, 0);
                return `₹${(total / 100).toFixed(2)}`;
              }
            },
          ];
          exportToCSV(filteredUsers, userColumns, `users-report-${date}.csv`);
          addToast('Users report exported successfully!', 'success');
          break;

        default:
          addToast('Please select a report type', 'warning');
      }
    } catch (error) {
      addToast('Failed to export report', 'error');
    }
  }

  return (
    <div className="space-y-6 animate-fadeIn max-w-[1600px] mx-auto">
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
        <Button onClick={exportReportToCSV}>
          <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          Export CSV
        </Button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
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
          {/* Filters for Projects */}
          {reportType === 'projects' && (
            <>
              <div className="mb-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Filter Projects</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Status</label>
                    <select
                      value={projectFilters.status}
                      onChange={(e) => setProjectFilters({ ...projectFilters, status: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-gray-100"
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="PLANNING">Planning</option>
                      <option value="ACTIVE">Active</option>
                      <option value="ON_HOLD">On Hold</option>
                      <option value="COMPLETED">Completed</option>
                      <option value="CANCELLED">Cancelled</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Start Date</label>
                    <input
                      type="date"
                      value={projectFilters.startDate}
                      onChange={(e) => setProjectFilters({ ...projectFilters, startDate: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-gray-100"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">End Date</label>
                    <input
                      type="date"
                      value={projectFilters.endDate}
                      onChange={(e) => setProjectFilters({ ...projectFilters, endDate: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-gray-100"
                    />
                  </div>
                  <div className="flex items-end">
                    <Button
                      variant="outline"
                      onClick={() => setProjectFilters({ status: 'ALL', startDate: '', endDate: '' })}
                      className="w-full"
                    >
                      Clear Filters
                    </Button>
                  </div>
                </div>
                <div className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                  Showing {filteredProjects.length} of {projects.length} projects
                </div>
              </div>
              <Table
                columns={projectColumns}
                data={filteredProjects}
                emptyMessage="No projects found"
              />
            </>
          )}

          {/* Filters for Timesheets */}
          {reportType === 'timesheets' && (
            <>
              <div className="mb-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Filter Timesheets</h3>
                <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Billable</label>
                    <select
                      value={timesheetFilters.billable}
                      onChange={(e) => setTimesheetFilters({ ...timesheetFilters, billable: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-gray-100"
                    >
                      <option value="ALL">All</option>
                      <option value="true">Billable</option>
                      <option value="false">Non-Billable</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Status</label>
                    <select
                      value={timesheetFilters.status}
                      onChange={(e) => setTimesheetFilters({ ...timesheetFilters, status: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-gray-100"
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="PENDING">Pending</option>
                      <option value="APPROVED">Approved</option>
                      <option value="REJECTED">Rejected</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Start Date</label>
                    <input
                      type="date"
                      value={timesheetFilters.startDate}
                      onChange={(e) => setTimesheetFilters({ ...timesheetFilters, startDate: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-gray-100"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">End Date</label>
                    <input
                      type="date"
                      value={timesheetFilters.endDate}
                      onChange={(e) => setTimesheetFilters({ ...timesheetFilters, endDate: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-gray-100"
                    />
                  </div>
                  <div className="flex items-end">
                    <Button
                      variant="outline"
                      onClick={() => setTimesheetFilters({ billable: 'ALL', status: 'ALL', startDate: '', endDate: '' })}
                      className="w-full"
                    >
                      Clear Filters
                    </Button>
                  </div>
                </div>
                <div className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                  Showing {filteredTimesheets.length} of {timesheets.length} timesheets
                </div>
              </div>
              <Table
                columns={timesheetColumns}
                data={filteredTimesheets}
                emptyMessage="No timesheets found"
              />
            </>
          )}

          {/* Filters for Expenses */}
          {reportType === 'expenses' && (
            <>
              <div className="mb-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Filter Expenses</h3>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Status</label>
                    <select
                      value={expenseFilters.status}
                      onChange={(e) => setExpenseFilters({ ...expenseFilters, status: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-gray-100"
                    >
                      <option value="ALL">All Statuses</option>
                      <option value="PENDING">Pending</option>
                      <option value="APPROVED">Approved</option>
                      <option value="REJECTED">Rejected</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Start Date</label>
                    <input
                      type="date"
                      value={expenseFilters.startDate}
                      onChange={(e) => setExpenseFilters({ ...expenseFilters, startDate: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-gray-100"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">End Date</label>
                    <input
                      type="date"
                      value={expenseFilters.endDate}
                      onChange={(e) => setExpenseFilters({ ...expenseFilters, endDate: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-gray-100"
                    />
                  </div>
                  <div className="flex items-end">
                    <Button
                      variant="outline"
                      onClick={() => setExpenseFilters({ status: 'ALL', startDate: '', endDate: '' })}
                      className="w-full"
                    >
                      Clear Filters
                    </Button>
                  </div>
                </div>
                <div className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                  Showing {filteredExpenses.length} of {expenses.length} expenses
                </div>
              </div>
              <Table
                columns={expenseColumns}
                data={filteredExpenses}
                emptyMessage="No expenses found"
              />
            </>
          )}

          {/* Filters for Users */}
          {reportType === 'users' && (
            <>
              <div className="mb-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">Filter Users</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Role</label>
                    <select
                      value={userFilters.role}
                      onChange={(e) => setUserFilters({ ...userFilters, role: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-indigo-500 dark:bg-gray-700 dark:text-gray-100"
                    >
                      <option value="ALL">All Roles</option>
                      <option value="ADMIN">Admin</option>
                      <option value="MANAGER">Manager</option>
                      <option value="SALES">Sales</option>
                      <option value="MEMBER">Member</option>
                    </select>
                  </div>
                  <div className="flex items-end">
                    <Button
                      variant="outline"
                      onClick={() => setUserFilters({ role: 'ALL' })}
                      className="w-full"
                    >
                      Clear Filters
                    </Button>
                  </div>
                </div>
                <div className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                  Showing {filteredUsers.length} of {users.length} users
                </div>
              </div>
              <Table
                columns={userColumns}
                data={filteredUsers}
                emptyMessage="No users found"
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
