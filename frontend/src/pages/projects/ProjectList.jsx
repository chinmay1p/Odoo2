import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api';
import { useAuth } from '../../contexts/AuthContext.jsx';
import {
  exportProjectsToCSV,
  exportProjectWiseInvoicesToCSV,
  exportDetailedProjectInvoicesToCSV,
  generateProjectWiseInvoiceData,
  downloadCombinedProjectInvoices,
  exportCombinedProjectInvoicesCSV
} from '../../utils/export.js';
import Card, { CardHeader, CardTitle, CardContent } from '../../components/Card.jsx';
import Button from '../../components/Button.jsx';
import Input, { Select, Textarea, Checkbox } from '../../components/Input.jsx';
import Modal from '../../components/Modal.jsx';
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
  const [exportDropdownOpen, setExportDropdownOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    client: '',
    budgetCents: 0,
    status: 'PLANNING',
    startDate: '',
    endDate: '',
    managerId: '',
    githubRepo: '',
    githubAutoCreateIssues: false,
    githubDefaultLabels: '',
    githubDefaultMilestone: ''
  });
  const [showGitHubSection, setShowGitHubSection] = useState(false);

  // Filter states
  const [searchInput, setSearchInput] = useState('');
  const [filters, setFilters] = useState({
    search: '',
    status: 'ALL',
    client: '',
    managerId: 'ALL',
    startDateFrom: '',
    startDateTo: '',
    endDateFrom: '',
    endDateTo: '',
    budgetMin: '',
    budgetMax: ''
  });
  const [showFilters, setShowFilters] = useState(false);
  const [managers, setManagers] = useState([]);
  const [groupBy, setGroupBy] = useState('none');

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters(prev => ({ ...prev, search: searchInput }));
    }, 500); // 500ms delay

    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    loadProjects();
  }, [filters]);

  useEffect(() => {
    loadManagers();
  }, []);

  useEffect(() => {
    // Close export dropdown when clicking outside
    function handleClickOutside(event) {
      if (exportDropdownOpen && !event.target.closest('.relative')) {
        setExportDropdownOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [exportDropdownOpen]);

  async function loadManagers() {
    try {
      const res = await api.get('/users?role=MANAGER');
      setManagers(res.data.users || []);
    } catch (error) {
      // Silently fail - managers filter is optional
    }
  }

  async function loadProjects() {
    try {
      setLoading(true);
      const params = {};

      if (filters.search) params.search = filters.search;
      if (filters.status !== 'ALL') params.status = filters.status;
      if (filters.client) params.client = filters.client;
      if (filters.managerId !== 'ALL') params.managerId = filters.managerId;
      if (filters.startDateFrom) params.startDateFrom = filters.startDateFrom;
      if (filters.startDateTo) params.startDateTo = filters.startDateTo;
      if (filters.endDateFrom) params.endDateFrom = filters.endDateFrom;
      if (filters.endDateTo) params.endDateTo = filters.endDateTo;
      if (filters.budgetMin) params.budgetMin = filters.budgetMin;
      if (filters.budgetMax) params.budgetMax = filters.budgetMax;

      const res = await api.get('/projects', { params });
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
        // For managers, use their own ID as manager. For admins, use the selected manager.
        managerId: user?.role === 'MANAGER' ? user.id : form.managerId || undefined,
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
        managerId: '',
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
      endDate: project.endDate ? new Date(project.endDate).toISOString().split('T')[0] : '',
      managerId: project.managerId || '',
      githubRepo: project.githubRepo || '',
      githubAutoCreateIssues: project.githubAutoCreateIssues || false,
      githubDefaultLabels: project.githubDefaultLabels?.join(', ') || '',
      githubDefaultMilestone: project.githubDefaultMilestone || ''
    });
    setEditModalOpen(true);
  }

  async function handleUpdateProject(e) {
    e.preventDefault();
    try {
      const data = {
        ...form,
        budgetCents: parseInt(form.budgetCents) * 100,
        // For managers, preserve their manager ID if they are editing their own project
        // For admins, use the selected manager
        managerId: user?.role === 'ADMIN' ? form.managerId || undefined : form.managerId,
        githubRepo: form.githubRepo?.trim() || undefined,
        githubAutoCreateIssues: form.githubAutoCreateIssues || false,
        githubDefaultLabels: form.githubDefaultLabels?.trim()
          ? form.githubDefaultLabels.split(',').map((l) => l.trim()).filter(Boolean)
          : undefined,
        githubDefaultMilestone: form.githubDefaultMilestone?.trim() || undefined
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
  const canDownloadInvoices = ['ADMIN', 'SALES'].includes(user?.role);
  const canExport = ['ADMIN', 'MANAGER', 'SALES'].includes(user?.role);

  function handleExport() {
    try {
      console.log('Export function called');
      console.log('Projects data:', projects);

      if (!projects || projects.length === 0) {
        addToast('No projects to export', 'warning');
        return;
      }

      console.log('Starting export for', projects.length, 'projects');
      const filename = `projects-${new Date().toISOString().split('T')[0]}.csv`;
      exportProjectsToCSV(projects, filename);
      addToast('Projects exported successfully!', 'success');
    } catch (error) {
      console.error('Export error:', error);
      addToast(`Failed to export projects: ${error.message}`, 'error');
    }
  }

  async function handleProjectWiseInvoiceExport(type = 'summary') {
    try {
      addToast('Fetching project-wise invoice data...', 'info');

      // Fetch project-wise invoice data from backend
      const response = await api.get('/financials/project-wise-invoices');
      const projectData = response.data.projectSummaries;

      const filename = `project-wise-invoices-${type}-${new Date().toISOString().split('T')[0]}.csv`;

      if (type === 'summary') {
        // Export summary view
        const summaryData = projectData.map(project => ({
          projectTitle: project.title,
          projectClient: project.client || 'No Client',
          projectStatus: project.status,
          projectManager: project.manager?.name || 'No Manager',
          projectBudget: `₹${(project.budgetCents / 100).toFixed(2)}`,
          invoiceCount: project.invoiceCount,
          totalAmount: `₹${(project.totalAmountCents / 100).toFixed(2)}`,
          paidAmount: `₹${(project.paidAmountCents / 100).toFixed(2)}`,
          pendingAmount: `₹${(project.pendingAmountCents / 100).toFixed(2)}`,
          invoiceNumbers: project.invoices.map(inv => inv.number).join(', ') || 'No Invoices',
          latestInvoiceDate: project.latestInvoiceDate
            ? new Date(project.latestInvoiceDate).toLocaleDateString()
            : 'No Invoices',
          firstInvoiceDate: project.firstInvoiceDate
            ? new Date(project.firstInvoiceDate).toLocaleDateString()
            : 'No Invoices',
        }));

        exportProjectWiseInvoicesToCSV(summaryData, filename);
      } else {
        // Export detailed view
        const detailedData = projectData.map(project => ({
          ...project,
          projectTitle: project.title,
          projectClient: project.client || 'No Client',
          projectManager: project.manager?.name || 'No Manager',
          projectBudget: `₹${(project.budgetCents / 100).toFixed(2)}`,
        }));

        exportDetailedProjectInvoicesToCSV(detailedData, filename);
      }

      addToast(`Project-wise invoices (${type}) exported successfully!`, 'success');
    } catch (error) {
      console.error('Export error:', error);
      addToast('Failed to export project-wise invoices', 'error');
    }
  }

  async function handleCombinedInvoiceDownload(projectId, projectTitle) {
    try {
      addToast('Generating combined invoice PDF...', 'info');
      await downloadCombinedProjectInvoices(projectId, projectTitle);
      addToast('Combined invoice PDF downloaded successfully!', 'success');
    } catch (error) {
      console.error('Download error:', error);

      // Provide specific error messages based on the error
      let errorMessage = 'Failed to download combined invoice PDF';

      if (error.message.includes('No invoices found for this project')) {
        errorMessage = `No invoices have been generated for "${projectTitle}" yet. Please ask your finance team to create invoices for this project first.`;
      } else if (error.message.includes('Project not found')) {
        errorMessage = 'Project not found. Please refresh the page and try again.';
      } else if (error.message) {
        errorMessage = error.message;
      }

      addToast(errorMessage, 'warning');
    }
  }

  async function handleCombinedInvoicesExport() {
    try {
      addToast('Fetching combined invoice data...', 'info');

      const response = await api.get('/financials/project-wise-invoices');
      const projectData = response.data.projectSummaries.filter(p => p.invoiceCount > 0);

      if (projectData.length === 0) {
        addToast('No projects with invoices found', 'warning');
        return;
      }

      const filename = `combined-project-invoices-${new Date().toISOString().split('T')[0]}.csv`;
      exportCombinedProjectInvoicesCSV(projectData, filename);

      addToast('Combined invoices data exported successfully!', 'success');
    } catch (error) {
      console.error('Export error:', error);
      addToast('Failed to export combined invoices data', 'error');
    }
  }

  // Calculate active filters count
  const activeFiltersCount = [
    filters.search,
    filters.status !== 'ALL',
    filters.client,
    filters.managerId !== 'ALL',
    filters.startDateFrom,
    filters.startDateTo,
    filters.endDateFrom,
    filters.endDateTo,
    filters.budgetMin,
    filters.budgetMax
  ].filter(Boolean).length;

  function clearFilters() {
    setSearchInput('');
    setFilters({
      search: '',
      status: 'ALL',
      client: '',
      managerId: 'ALL',
      startDateFrom: '',
      startDateTo: '',
      endDateFrom: '',
      endDateTo: '',
      budgetMin: '',
      budgetMax: ''
    });
  }

  // Group projects by selected criteria
  const groupedProjects = () => {
    if (groupBy === 'none') {
      return { 'All Projects': projects };
    }

    const groups = {};
    projects.forEach(project => {
      let key;
      switch (groupBy) {
        case 'status':
          key = project.status.replace('_', ' ');
          break;
        case 'manager':
          key = project.manager?.name || 'Unassigned';
          break;
        case 'client':
          key = project.client || 'No Client';
          break;
        default:
          key = 'All Projects';
      }
      if (!groups[key]) groups[key] = [];
      groups[key].push(project);
    });

    return groups;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn max-w-[1600px] mx-auto">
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
        <div className="flex gap-3">
          {canExport && (
            <div className="relative">
              <Button
                variant="outline"
                onClick={() => setExportDropdownOpen(!exportDropdownOpen)}
                className="relative"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Export
                <svg className="w-4 h-4 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </Button>

              {exportDropdownOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg z-10">
                  <div className="py-1">
                    <button
                      onClick={() => {
                        console.log('Export button clicked');
                        handleExport();
                        setExportDropdownOpen(false);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                    >
                      <div className="font-medium">Export Projects</div>
                      <div className="text-xs text-gray-500">Basic project information</div>
                    </button>
                    <button
                      onClick={() => {
                        handleProjectWiseInvoiceExport('summary');
                        setExportDropdownOpen(false);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                    >
                      <div className="font-medium">Project-wise Invoice Summary</div>
                      <div className="text-xs text-gray-500">Invoice totals per project</div>
                    </button>
                    <button
                      onClick={() => {
                        handleProjectWiseInvoiceExport('detailed');
                        setExportDropdownOpen(false);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                    >
                      <div className="font-medium">Detailed Project Invoices</div>
                      <div className="text-xs text-gray-500">All invoices with project details</div>
                    </button>
                    {canDownloadInvoices && (
                      <>
                        <div className="border-t border-gray-200 dark:border-gray-600"></div>
                        <button
                          onClick={() => {
                            handleCombinedInvoicesExport();
                            setExportDropdownOpen(false);
                          }}
                          className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                        >
                          <div className="font-medium">📄 Combined Invoices Report</div>
                          <div className="text-xs text-gray-500">Detailed combined invoice analysis</div>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
          {canCreate && (
            <Button onClick={() => setModalOpen(true)}>
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              New Project
            </Button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED'].map((status) => {
          const count = projects.filter(p => p.status === status).length;
          return (
            <Card key={status} padding={false} className="p-6">
              <div className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">
                {status.replace('_', ' ')}
              </div>
              <div className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                {count}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Search Bar & Actions */}
      <Card className="p-6">
        <div className="flex flex-col lg:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <Input
                placeholder="Search projects by title, description, or client..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-10 w-full"
              />
            </div>
          </div>
          <div className="flex gap-3">
            <Select
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value)}
              className="min-w-[160px]"
            >
              <option value="none">No Grouping</option>
              <option value="status">Group by Status</option>
              <option value="manager">Group by Manager</option>
              <option value="client">Group by Client</option>
            </Select>
            <Button
              variant={showFilters ? 'primary' : 'outline'}
              onClick={() => setShowFilters(!showFilters)}
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
              </svg>
              Filters
              {activeFiltersCount > 0 && (
                <span className="ml-2 inline-flex items-center justify-center px-2 py-0.5 rounded-full text-xs font-medium bg-white dark:bg-gray-800 text-blue-600 dark:text-blue-400 min-w-[20px]">
                  {activeFiltersCount}
                </span>
              )}
            </Button>
          </div>
        </div>
      </Card>

      {/* Advanced Filters */}
      {showFilters && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Advanced Filters</CardTitle>
              {activeFiltersCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  Clear All
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {/* Row 1 */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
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

                {managers.length > 0 && (
                  <Select
                    label="Manager"
                    value={filters.managerId}
                    onChange={(e) => setFilters({ ...filters, managerId: e.target.value })}
                  >
                    <option value="ALL">All Managers</option>
                    {managers.map(m => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </Select>
                )}
              </div>

              {/* Row 2: Budget Range */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Input
                  label="Min Budget (₹)"
                  type="number"
                  placeholder="0"
                  value={filters.budgetMin}
                  onChange={(e) => setFilters({ ...filters, budgetMin: e.target.value })}
                />
                <Input
                  label="Max Budget (₹)"
                  type="number"
                  placeholder="0"
                  value={filters.budgetMax}
                  onChange={(e) => setFilters({ ...filters, budgetMax: e.target.value })}
                />
              </div>

              {/* Row 3: Start Date Range */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Input
                  label="Start Date From"
                  type="date"
                  value={filters.startDateFrom}
                  onChange={(e) => setFilters({ ...filters, startDateFrom: e.target.value })}
                />
                <Input
                  label="Start Date To"
                  type="date"
                  value={filters.startDateTo}
                  onChange={(e) => setFilters({ ...filters, startDateTo: e.target.value })}
                />
              </div>

              {/* Row 4: End Date Range */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Input
                  label="End Date From"
                  type="date"
                  value={filters.endDateFrom}
                  onChange={(e) => setFilters({ ...filters, endDateFrom: e.target.value })}
                />
                <Input
                  label="End Date To"
                  type="date"
                  value={filters.endDateTo}
                  onChange={(e) => setFilters({ ...filters, endDateTo: e.target.value })}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Projects Cards */}
      {groupBy === 'none' ? (
        <div>
          <div className="mb-4">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
              All Projects
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              {projects.length} project{projects.length !== 1 ? 's' : ''} found
            </p>
          </div>
          {projects.length === 0 ? (
            <Card>
              <CardContent className="text-center py-12">
                <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                </svg>
                <p className="mt-4 text-gray-500 dark:text-gray-400">
                  No projects yet. Create your first project to get started!
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {projects.map(project => (
                <ProjectCard
                  key={project.id}
                  project={project}
                  canCreate={canCreate}
                  onEdit={openEditModal}
                  onDownloadInvoices={handleCombinedInvoiceDownload}
                  canDownloadInvoices={canDownloadInvoices}
                />
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {Object.entries(groupedProjects()).map(([groupName, groupProjects]) => (
            <div key={groupName}>
              <div className="mb-4">
                <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
                  {groupName}
                  <span className="ml-2 text-sm font-normal text-gray-500 dark:text-gray-400">
                    ({groupProjects.length})
                  </span>
                </h2>
              </div>
              {groupProjects.length === 0 ? (
                <Card>
                  <CardContent className="text-center py-8">
                    <p className="text-gray-500 dark:text-gray-400">
                      No projects in {groupName}
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {groupProjects.map(project => (
                    <ProjectCard
                      key={project.id}
                      project={project}
                      canCreate={canCreate}
                      onEdit={openEditModal}
                      onDownloadInvoices={handleCombinedInvoiceDownload}
                      canDownloadInvoices={canDownloadInvoices}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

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
        <form id="create-project-form" onSubmit={handleSubmit} className="space-y-6">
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

          <div className="grid grid-cols-2 gap-6">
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

          {user?.role === 'ADMIN' && (
            <Select
              label="Project Manager"
              value={form.managerId}
              onChange={(e) => setForm({ ...form, managerId: e.target.value })}
              required
            >
              <option value="">Select Manager</option>
              {managers.map(manager => (
                <option key={manager.id} value={manager.id}>{manager.name}</option>
              ))}
            </Select>
          )}

          <div className="grid grid-cols-2 gap-6">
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
          <div className="border-t border-gray-200 dark:border-gray-700 pt-6 mt-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100">
                  GitHub Integration
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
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
              <div className="space-y-6 bg-gray-50 dark:bg-gray-800/50 p-6 rounded-lg">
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
        <form onSubmit={handleUpdateProject} className="space-y-6">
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

          <div className="grid grid-cols-2 gap-6">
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

          {user?.role === 'ADMIN' && (
            <Select
              label="Project Manager"
              value={form.managerId}
              onChange={(e) => setForm({ ...form, managerId: e.target.value })}
              required
            >
              <option value="">Select Manager</option>
              {managers.map(manager => (
                <option key={manager.id} value={manager.id}>{manager.name}</option>
              ))}
            </Select>
          )}

          <div className="grid grid-cols-2 gap-6">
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

// ProjectCard Component
function ProjectCard({ project, canCreate, onEdit, onDownloadInvoices, canDownloadInvoices }) {
  return (
    <Card className="flex flex-col h-full hover:shadow-lg transition-shadow">
      <CardContent className="flex-1 p-6 space-y-4">
        {/* Header with Status */}
        <div className="flex items-start justify-between">
          <div className="flex-1 min-w-0">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2 truncate">
              {project.title}
            </h3>
            <StatusBadge status={project.status} />
          </div>
          {canCreate && (
            <button
              onClick={() => onEdit(project)}
              className="ml-3 p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors flex-shrink-0"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            </button>
          )}
        </div>

        {/* Description */}
        {project.description && (
          <p className="text-sm text-gray-600 dark:text-gray-400 line-clamp-2">
            {project.description}
          </p>
        )}

        {/* Client & Budget */}
        <div className="grid grid-cols-2 gap-4 py-4 border-y border-gray-200 dark:border-gray-700">
          <div>
            <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Client</div>
            <div className="text-sm font-medium text-gray-900 dark:text-gray-100">
              {project.client || <span className="text-gray-400">Not set</span>}
            </div>
          </div>
          <div>
            <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Budget</div>
            <div className="text-sm font-semibold text-gray-900 dark:text-gray-100">
              ₹{(project.budgetCents / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>
        </div>

        {/* Timeline */}
        <div>
          <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Timeline</div>
          {project.startDate || project.endDate ? (
            <div className="text-sm text-gray-700 dark:text-gray-300">
              {project.startDate && (
                <span>{new Date(project.startDate).toLocaleDateString()}</span>
              )}
              {project.startDate && project.endDate && <span className="mx-2">→</span>}
              {project.endDate && (
                <span>{new Date(project.endDate).toLocaleDateString()}</span>
              )}
            </div>
          ) : (
            <div className="text-sm text-gray-400">Not set</div>
          )}
        </div>

        {/* Progress Bar */}
        {project.taskStats && (
          <div>
            <div className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-2">Progress</div>
            <ProgressBar taskStats={project.taskStats} showLabel={false} size="sm" />
          </div>
        )}

        {/* Manager */}
        {project.manager && (
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-xs font-medium">
              {project.manager.name[0].toUpperCase()}
            </div>
            <div>
              <div className="text-xs text-gray-500 dark:text-gray-400">Manager</div>
              <div className="text-sm font-medium text-gray-700 dark:text-gray-300">
                {project.manager.name}
              </div>
            </div>
          </div>
        )}

        {/* Stats */}
        {project._count && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-gray-50 dark:bg-gray-800/50 rounded-lg">
            <div className="text-center">
              <div className="text-xl font-bold text-gray-900 dark:text-gray-100">
                {project._count.tasks || 0}
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">Tasks</div>
            </div>
            <div className="text-center">
              <div className="text-xl font-bold text-gray-900 dark:text-gray-100">
                {project._count.members || 0}
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">Members</div>
            </div>
            <div className="text-center">
              <div className="text-xl font-bold text-gray-900 dark:text-gray-100">
                {project._count.timesheets || 0}
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">Logs</div>
            </div>
            <div className="text-center">
              <div className={`text-xl font-bold ${(project._count.invoices || 0) > 0 ? 'text-green-600 dark:text-green-400' : 'text-gray-900 dark:text-gray-100'}`}>
                {project._count.invoices || 0}
              </div>
              <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">Invoices</div>
            </div>
          </div>
        )}
      </CardContent>

      {/* Footer with Actions */}
      <div className="px-6 pb-6 space-y-3">
        <Link to={`/dashboard/tasks/${project.id}`} className="block">
          <Button className="w-full" variant="outline">
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
            </svg>
            View Tasks
          </Button>
        </Link>

        {/* Combined Invoice Download Button */}
        {canDownloadInvoices && (
          <Button
            className="w-full"
            variant="secondary"
            onClick={() => onDownloadInvoices && onDownloadInvoices(project.id, project.title)}
            title={
              project._count?.invoices === 0
                ? "No invoices available for this project"
                : "Download combined invoices for this project as PDF"
            }
            disabled={project._count?.invoices === 0}
          >
            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            {project._count?.invoices === 0 ? 'No Invoices Available' : 'Download Invoices PDF'}
          </Button>
        )}
      </div>
    </Card>
  );
}
