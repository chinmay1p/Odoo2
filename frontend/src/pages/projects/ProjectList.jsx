import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';
import { useAuth } from '../../contexts/AuthContext.jsx';
import Card, { CardHeader, CardTitle, CardContent } from '../../components/Card.jsx';
import Button from '../../components/Button.jsx';
import Input, { Select, Textarea, Checkbox } from '../../components/Input.jsx';
import Modal from '../../components/Modal.jsx';
import Table from '../../components/Table.jsx';
import { StatusBadge } from '../../components/Badge.jsx';
import { useToast } from '../../components/Toast.jsx';
import LoadingSpinner from '../../components/LoadingSpinner.jsx';
import ProgressBar from '../../components/ProgressBar.jsx';

export default function ProjectList() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    client: '',
    budgetCents: 0,
    status: 'PLANNING',
    startDate: '',
    endDate: '',
    githubRepo: '',
    githubAutoCreateIssues: false,
    githubDefaultLabels: '',
    githubDefaultMilestone: ''
  });
  const [showGitHubSection, setShowGitHubSection] = useState(false);

  // Filter states
  const [filters, setFilters] = useState({
    status: 'ALL',
    client: '',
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
        budgetCents: parseInt(form.budgetCents) * 100, // Convert to cents
        // Only include GitHub fields if repository is provided
        githubRepo: form.githubRepo?.trim() || undefined,
        githubAutoCreateIssues: form.githubAutoCreateIssues || false,
        githubDefaultLabels: form.githubDefaultLabels?.trim()
          ? form.githubDefaultLabels.split(',').map((l) => l.trim()).filter(Boolean)
          : undefined,
        githubDefaultMilestone: form.githubDefaultMilestone?.trim() || undefined,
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
        endDate: '',
        githubRepo: '',
        githubAutoCreateIssues: false,
        githubDefaultLabels: '',
        githubDefaultMilestone: ''
      });
      setShowGitHubSection(false);
      loadProjects();
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to create project', 'error');
    }
  }

  function openEditModal(project) {
    setEditingProject(project);
    setForm({
      title: project.title,
      description: project.description || '',
      client: project.client || '',
      budgetCents: project.budgetCents / 100,
      status: project.status,
      startDate: project.startDate ? new Date(project.startDate).toISOString().split('T')[0] : '',
      endDate: project.endDate ? new Date(project.endDate).toISOString().split('T')[0] : ''
    });
    setEditModalOpen(true);
  }

  async function handleUpdateProject(e) {
    e.preventDefault();
    try {
      const data = {
        ...form,
        budgetCents: parseInt(form.budgetCents) * 100
      };
      await api.patch(`/projects/${editingProject.id}`, data);
      addToast('Project updated successfully!', 'success');
      setEditModalOpen(false);
      setEditingProject(null);
      loadProjects();
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to update project', 'error');
    }
  }

  const canCreate = ['ADMIN', 'MANAGER'].includes(user?.role);

  // Filter projects based on filter criteria
  const filteredProjects = projects.filter(project => {
    if (filters.status !== 'ALL' && project.status !== filters.status) return false;
    if (filters.client && !project.client?.toLowerCase().includes(filters.client.toLowerCase())) return false;
    if (filters.startDate && project.startDate) {
      const projectStart = new Date(project.startDate);
      const filterStart = new Date(filters.startDate);
      if (projectStart < filterStart) return false;
    }
    if (filters.endDate && project.endDate) {
      const projectEnd = new Date(project.endDate);
      const filterEnd = new Date(filters.endDate);
      if (projectEnd > filterEnd) return false;
    }
    return true;
  });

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
        <span className="font-medium">₹{(row.budgetCents / 100).toFixed(2)}</span>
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
      header: 'Progress',
      render: (row) => (
        <div className="min-w-[200px]">
          <ProgressBar taskStats={row.taskStats} showLabel={false} size="sm" />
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
          {canCreate && (
            <Button size="sm" variant="ghost" onClick={() => openEditModal(row)}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </Button>
          )}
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
          const count = filteredProjects.filter(p => p.status === status).length;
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

      {/* Filters */}
      <Card>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Select
              label="Status"
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            >
              <option value="ALL">All Status</option>
              <option value="PLANNING">Planning</option>
              <option value="ACTIVE">Active</option>
              <option value="ON_HOLD">On Hold</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </Select>

            <Input
              label="Client"
              placeholder="Search by client name"
              value={filters.client}
              onChange={(e) => setFilters({ ...filters, client: e.target.value })}
            />

            <Input
              label="Start Date From"
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
            />

            <Input
              label="End Date Until"
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
            />
          </div>

          {(filters.status !== 'ALL' || filters.client || filters.startDate || filters.endDate) && (
            <div className="mt-4 flex items-center gap-2">
              <span className="text-sm text-gray-600 dark:text-gray-400">
                Showing {filteredProjects.length} of {projects.length} projects
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setFilters({
                  status: 'ALL',
                  client: '',
                  startDate: '',
                  endDate: ''
                })}
              >
                Clear Filters
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Projects Table */}
      <Card>
        <CardHeader>
          <CardTitle>All Projects</CardTitle>
        </CardHeader>
        <CardContent>
          <Table
            columns={columns}
            data={filteredProjects}
            emptyMessage="No projects yet. Create your first project to get started!"
          />
        </CardContent>
      </Card>

      {/* Create Project Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setShowGitHubSection(false);
        }}
        title="Create New Project"
        size="lg"
        footer={
          <>
            <Button
              variant="ghost"
              type="button"
              onClick={() => {
                setModalOpen(false);
                setShowGitHubSection(false);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" form="create-project-form">
              Create Project
            </Button>
          </>
        }
      >
        <form id="create-project-form" onSubmit={handleSubmit} className="space-y-4">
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
              label="Budget (₹)"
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

          {/* GitHub Integration Section */}
          <div className="border-t border-gray-200 dark:border-gray-700 pt-4 mt-4">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100">
                  GitHub Integration
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Link a GitHub repository to automatically create issues from Slack tasks
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGitHubSection(!showGitHubSection)}
                className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 text-sm font-medium"
              >
                {showGitHubSection ? 'Hide' : 'Show'}
              </button>
            </div>

            {showGitHubSection && (
              <div className="space-y-4 bg-gray-50 dark:bg-gray-800/50 p-4 rounded-lg">
                <Input
                  label="GitHub Repository"
                  placeholder="owner/repo or https://github.com/owner/repo"
                  value={form.githubRepo}
                  onChange={(e) => {
                    const value = e.target.value;
                    setForm({ ...form, githubRepo: value });
                    // Auto-show advanced options when repo is entered
                    if (value.trim() && !showGitHubSection) {
                      setShowGitHubSection(true);
                    }
                  }}
                  helperText="Enter repository in format: owner/repo (e.g., myorg/myrepo or https://github.com/myorg/myrepo)"
                />

                {form.githubRepo?.trim() && (
                  <>
                    <Checkbox
                      label="Automatically create GitHub issues when tasks are assigned via Slack"
                      checked={form.githubAutoCreateIssues}
                      onChange={(e) =>
                        setForm({ ...form, githubAutoCreateIssues: e.target.checked })
                      }
                    />

                    <Input
                      label="Default Labels (comma-separated)"
                      placeholder="bug, enhancement, urgent"
                      value={form.githubDefaultLabels}
                      onChange={(e) =>
                        setForm({ ...form, githubDefaultLabels: e.target.value })
                      }
                      helperText="Labels to automatically apply to GitHub issues (optional)"
                    />

                    <Input
                      label="Default Milestone"
                      placeholder="Sprint 1"
                      value={form.githubDefaultMilestone}
                      onChange={(e) =>
                        setForm({ ...form, githubDefaultMilestone: e.target.value })
                      }
                      helperText="Default milestone for GitHub issues (optional)"
                    />
                  </>
                )}
              </div>
            )}
          </div>
        </form>
      </Modal>

      {/* Edit Project Modal */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => {
          setEditModalOpen(false);
          setEditingProject(null);
        }}
        title="Edit Project"
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => {
              setEditModalOpen(false);
              setEditingProject(null);
            }}>
              Cancel
            </Button>
            <Button onClick={handleUpdateProject}>Update Project</Button>
          </>
        }
      >
        <form onSubmit={handleUpdateProject} className="space-y-4">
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
              label="Budget (₹)"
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
