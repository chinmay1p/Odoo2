import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';
import { useAuth } from '../../contexts/AuthContext.jsx';
import Card, { CardHeader, CardTitle, CardContent } from '../../components/Card.jsx';
import Button from '../../components/Button.jsx';
import Input, { Select, Textarea } from '../../components/Input.jsx';
import Modal from '../../components/Modal.jsx';
import Table from '../../components/Table.jsx';
import { StatusBadge } from '../../components/Badge.jsx';
import { useToast } from '../../components/Toast.jsx';
import LoadingSpinner from '../../components/LoadingSpinner.jsx';

export default function ProjectList() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    client: '',
    budgetCents: 0,
    status: 'PLANNING',
    startDate: '',
    endDate: ''
  });

  useEffect(() => {
    loadProjects();
  }, []);

  async function loadProjects() {
    try {
      setLoading(true);
      const res = await api.get('/projects');
      setProjects(res.data.projects || []);
    } catch (error) {
      addToast('Failed to load projects', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      const data = {
        ...form,
        budgetCents: parseInt(form.budgetCents) * 100 // Convert to cents
      };
      await api.post('/projects', data);
      addToast('Project created successfully!', 'success');
      setModalOpen(false);
      setForm({
        title: '',
        description: '',
        client: '',
        budgetCents: 0,
        status: 'PLANNING',
        startDate: '',
        endDate: ''
      });
      loadProjects();
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to create project', 'error');
    }
  }

  const canCreate = ['ADMIN', 'MANAGER'].includes(user?.role);

  const columns = [
    {
      header: 'Project',
      accessor: 'title',
      render: (row) => (
        <div>
          <div className="font-medium text-gray-900 dark:text-gray-100">{row.title}</div>
          {row.description && (
            <div className="text-sm text-gray-500 dark:text-gray-400 truncate max-w-md">
              {row.description}
            </div>
          )}
        </div>
      ),
    },
    {
      header: 'Client',
      accessor: 'client',
      render: (row) => row.client || <span className="text-gray-400">—</span>,
    },
    {
      header: 'Status',
      accessor: 'status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      header: 'Budget',
      accessor: 'budgetCents',
      render: (row) => (
        <span className="font-medium">${(row.budgetCents / 100).toFixed(2)}</span>
      ),
    },
    {
      header: 'Timeline',
      render: (row) => (
        <div className="text-sm">
          {row.startDate && (
            <div>{new Date(row.startDate).toLocaleDateString()}</div>
          )}
          {row.endDate && (
            <div className="text-gray-500 dark:text-gray-400">
              to {new Date(row.endDate).toLocaleDateString()}
            </div>
          )}
          {!row.startDate && !row.endDate && (
            <span className="text-gray-400">Not set</span>
          )}
        </div>
      ),
    },
    {
      header: 'Actions',
      render: (row) => (
        <div className="flex gap-2">
          <Link to={`/dashboard/tasks/${row.id}`}>
            <Button size="sm" variant="outline">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
              </svg>
              Tasks
            </Button>
          </Link>
          <Button size="sm" variant="ghost">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          </Button>
        </div>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            Projects
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Manage your projects and track progress
          </p>
        </div>
        {canCreate && (
          <Button onClick={() => setModalOpen(true)}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            New Project
          </Button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED'].map((status) => {
          const count = projects.filter(p => p.status === status).length;
          return (
            <Card key={status} padding={false} className="p-4">
              <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                {status.replace('_', ' ')}
              </div>
              <div className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                {count}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Projects Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Projects</CardTitle>
        </CardHeader>
        <CardContent>
          <Table
            columns={columns}
            data={projects}
            emptyMessage="No projects yet. Create your first project to get started!"
          />
        </CardContent>
      </Card>

      {/* Create Project Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create New Project"
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit}>Create Project</Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Project Title"
            placeholder="Enter project name"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />

          <Textarea
            label="Description"
            placeholder="Enter project description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={3}
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Client"
              placeholder="Client name"
              value={form.client}
              onChange={(e) => setForm({ ...form, client: e.target.value })}
            />

            <Input
              label="Budget ($)"
              type="number"
              placeholder="0.00"
              value={form.budgetCents}
              onChange={(e) => setForm({ ...form, budgetCents: e.target.value })}
            />
          </div>

          <Select
            label="Status"
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            <option value="PLANNING">Planning</option>
            <option value="ACTIVE">Active</option>
            <option value="ON_HOLD">On Hold</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </Select>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Start Date"
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            />

            <Input
              label="End Date"
              type="date"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
