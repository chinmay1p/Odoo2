import React, { useEffect, useState } from 'react';
import api from '../../api';
import Card, { CardHeader, CardTitle, CardContent } from '../../components/Card.jsx';
import Table from '../../components/Table.jsx';
import StatCard from '../../components/StatCard.jsx';
import Badge, { StatusBadge } from '../../components/Badge.jsx';
import Button from '../../components/Button.jsx';
import LoadingSpinner from '../../components/LoadingSpinner.jsx';
import Modal from '../../components/Modal.jsx';
import Input, { Select } from '../../components/Input.jsx';
import { useToast } from '../../components/Toast.jsx';

export default function AdminDashboard() {
  const [users, setUsers] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showUserModal, setShowUserModal] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'MEMBER'
  });
  const { addToast } = useToast();

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      const [usersRes, projectsRes] = await Promise.all([
        api.get('/users'),
        api.get('/projects')
      ]);
      setUsers(usersRes.data.users || []);
      setProjects(projectsRes.data.projects || []);
    } catch (error) {
      console.error('Failed to load data:', error);
      addToast('Failed to load data', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdateProjectStatus(projectId, newStatus) {
    try {
      await api.patch(`/projects/${projectId}`, { status: newStatus });
      addToast('Project status updated', 'success');
      loadData(); // Refresh data to update the dashboard
    } catch (error) {
      console.error('Failed to update project status:', error);
      addToast('Failed to update project status', 'error');
    }
  }

  async function handleCreateUser(e) {
    e.preventDefault();
    try {
      const response = await api.post('/users', formData);
      addToast('User created successfully', 'success');
      setShowUserModal(false);
      setFormData({ name: '', email: '', password: '', role: 'MEMBER' });
      loadData(); // Refresh the user list
    } catch (error) {
      console.error('Failed to create user:', error);
      addToast(error.response?.data?.error || 'Failed to create user', 'error');
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const stats = {
    totalUsers: users.length,
    totalProjects: projects.length,
    activeProjects: projects.filter(p => p.status === 'ACTIVE' || p.status === 'PLANNING').length,
    completedProjects: projects.filter(p => p.status === 'COMPLETED').length,
  };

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
      render: (row) => (
        <Badge variant={
          row.role === 'ADMIN' ? 'danger' :
          row.role === 'MANAGER' ? 'primary' :
          row.role === 'SALES' ? 'success' : 'default'
        }>
          {row.role}
        </Badge>
      ),
    },
    {
      header: 'Joined',
      accessor: 'createdAt',
      render: (row) => new Date(row.createdAt).toLocaleDateString(),
    },
    {
      header: 'Actions',
      render: (row) => (
        <div className="flex gap-2">
          <Button size="sm" variant="ghost">View</Button>
          <Button size="sm" variant="ghost">Edit</Button>
        </div>
      ),
    },
  ];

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
      render: (row) => (
        <select
          value={row.status}
          onChange={(e) => handleUpdateProjectStatus(row.id, e.target.value)}
          className="px-2 py-1 text-sm rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-blue-500"
        >
          <option value="PLANNING">Planning</option>
          <option value="ACTIVE">Active</option>
          <option value="ON_HOLD">On Hold</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
      ),
    },
    {
      header: 'Budget',
      accessor: 'budgetCents',
      render: (row) => `₹${(row.budgetCents / 100).toFixed(2)}`,
    },
    {
      header: 'Created',
      accessor: 'createdAt',
      render: (row) => new Date(row.createdAt).toLocaleDateString(),
    },
  ];

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            Admin Dashboard
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Manage users, projects, and system settings
          </p>
        </div>
        <Button onClick={() => setShowUserModal(true)}>
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
          </svg>
          New User
        </Button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Users"
          value={stats.totalUsers}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          }
          variant="default"
          change={12.5}
        />
        <StatCard
          title="Total Projects"
          value={stats.totalProjects}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
            </svg>
          }
          variant="purple"
          change={8.2}
        />
        <StatCard
          title="Active Projects"
          value={stats.activeProjects}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          }
          variant="success"
          change={15.3}
        />
        <StatCard
          title="Completed"
          value={stats.completedProjects}
          icon={
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          }
          variant="cyan"
          change={-2.4}
        />
      </div>

      {/* Users Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Team Members</CardTitle>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                Manage user accounts and roles
              </p>
            </div>
            <Button variant="outline" size="sm">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Export
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table
            columns={userColumns}
            data={users}
            emptyMessage="No users found"
          />
        </CardContent>
      </Card>

      {/* Projects Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Recent Projects</CardTitle>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                Overview of all projects in the system
              </p>
            </div>
            <Button variant="outline" size="sm">
              View All
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <Table
            columns={projectColumns}
            data={projects.slice(0, 5)}
            emptyMessage="No projects found"
          />
        </CardContent>
      </Card>

      {/* New User Modal */}
      <Modal
        isOpen={showUserModal}
        onClose={() => {
          setShowUserModal(false);
          setFormData({ name: '', email: '', password: '', role: 'MEMBER' });
        }}
        title="Create New User"
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <Input
            label="Full Name"
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
            placeholder="John Doe"
          />
          <Input
            label="Email"
            type="email"
            value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            required
            placeholder="john@example.com"
          />
          <Input
            label="Password"
            type="password"
            value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            required
            placeholder="••••••••"
            minLength={6}
          />
          <Select
            label="Role"
            value={formData.role}
            onChange={(e) => setFormData({ ...formData, role: e.target.value })}
            required
          >
            <option value="MEMBER">Member</option>
            <option value="MANAGER">Manager</option>
            <option value="SALES">Sales</option>
            <option value="ADMIN">Admin</option>
          </Select>
          <div className="flex justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setShowUserModal(false);
                setFormData({ name: '', email: '', password: '', role: 'MEMBER' });
              }}
            >
              Cancel
            </Button>
            <Button type="submit">
              Create User
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
