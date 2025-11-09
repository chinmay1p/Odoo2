import React, { useEffect, useState } from 'react';
import api from '../../api';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useToast } from '../../components/Toast.jsx';
import Card, { CardHeader, CardTitle, CardContent } from '../../components/Card.jsx';
import Button from '../../components/Button.jsx';
import Input, { Select, Checkbox } from '../../components/Input.jsx';
import Modal from '../../components/Modal.jsx';
import Table from '../../components/Table.jsx';
import { StatusBadge } from '../../components/Badge.jsx';
import LoadingSpinner from '../../components/LoadingSpinner.jsx';
import { exportTimesheetsToCSV } from '../../utils/export.js';

export default function Timesheets() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [timesheets, setTimesheets] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    projectId: '',
    taskId: '',
    date: new Date().toISOString().split('T')[0],
    hours: 8,
    billable: true,
    notes: ''
  });

  // Filter states
  const [filters, setFilters] = useState({
    status: 'ALL',
    billable: 'ALL',
    projectId: 'ALL',
    startDate: '',
    endDate: ''
  });

  const isManager = user?.role === 'MANAGER';

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      const [timesheetsRes, projectsRes] = await Promise.all([
        isManager
          ? api.get('/manager/analytics/pending-approvals').then(res => ({ data: { timesheets: res.data.timesheets } }))
          : api.get('/timesheets'),
        api.get('/projects')
      ]);
      setTimesheets(timesheetsRes.data.timesheets || []);
      setProjects(projectsRes.data.projects || []);
    } catch (error) {
      addToast('Failed to load timesheets', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      await api.post('/timesheets', {
        ...form,
        hours: parseFloat(form.hours),
        taskId: form.taskId || undefined
      });
      addToast('Timesheet entry added!', 'success');
      setModalOpen(false);
      resetForm();
      loadData();
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to add timesheet', 'error');
    }
  }

  function resetForm() {
    setForm({
      projectId: '',
      taskId: '',
      date: new Date().toISOString().split('T')[0],
      hours: 8,
      billable: true,
      notes: ''
    });
  }

  const canApprove = false; // Remove this logic - handled per role in columns

  // Filter timesheets based on filter criteria
  const filteredTimesheets = timesheets.filter(timesheet => {
    if (filters.status !== 'ALL' && timesheet.status !== filters.status) return false;
    if (filters.billable !== 'ALL') {
      const isBillable = filters.billable === 'TRUE';
      if (timesheet.billable !== isBillable) return false;
    }
    if (filters.projectId !== 'ALL' && timesheet.projectId !== filters.projectId) return false;
    if (filters.startDate) {
      const timesheetDate = new Date(timesheet.date);
      const startDate = new Date(filters.startDate);
      if (timesheetDate < startDate) return false;
    }
    if (filters.endDate) {
      const timesheetDate = new Date(timesheet.date);
      const endDate = new Date(filters.endDate);
      if (timesheetDate > endDate) return false;
    }
    return true;
  });

  const totalHours = filteredTimesheets.reduce((sum, t) => sum + t.hours, 0);
  const billableHours = filteredTimesheets.filter(t => t.billable).reduce((sum, t) => sum + t.hours, 0);
  const thisWeekHours = filteredTimesheets
    .filter(t => {
      const date = new Date(t.date);
      const now = new Date();
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return date >= weekAgo;
    })
    .reduce((sum, t) => sum + t.hours, 0);

  const columns = [
    {
      header: 'Date',
      accessor: 'date',
      render: (row) => new Date(row.date).toLocaleDateString('en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      }),
    },
    ...(isManager ? [{
      header: 'Employee',
      render: (row) => (
        <div className="font-medium text-gray-900 dark:text-gray-100">
          {row.user?.name || 'N/A'}
        </div>
      ),
    }] : []),
    {
      header: 'Project',
      render: (row) => (
        <div>
          <div className="font-medium text-gray-900 dark:text-gray-100">
            {row.project?.title || 'N/A'}
          </div>
          {row.task?.title && (
            <div className="text-sm text-gray-500 dark:text-gray-400">
              {row.task.title}
            </div>
          )}
        </div>
      ),
    },
    {
      header: 'Hours',
      accessor: 'hours',
      render: (row) => (
        <span className="font-semibold text-gray-900 dark:text-gray-100">
          {row.hours}h
        </span>
      ),
    },
    {
      header: 'Type',
      accessor: 'billable',
      render: (row) => (
        <StatusBadge status={row.billable ? 'APPROVED' : 'DRAFT'}>
          {row.billable ? 'Billable' : 'Non-billable'}
        </StatusBadge>
      ),
    },
    {
      header: 'Status',
      accessor: 'status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    ...(isManager ? [] : [{
      header: 'Approved By',
      render: (row) => (
        <span className="text-sm text-gray-600 dark:text-gray-400">
          {row.approvedBy?.name || '—'}
        </span>
      ),
    }]),
    {
      header: 'Actions',
      render: (row) => (
        <div className="flex gap-2">
          {isManager && row.status === 'SUBMITTED' && (
            <>
              <Button
                size="sm"
                variant="success"
                onClick={() => handleApprove(row.id, 'APPROVED')}
              >
                Approve
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => handleApprove(row.id, 'REJECTED')}
              >
                Reject
              </Button>
            </>
          )}
          {!isManager && row.status === 'DRAFT' && row.userId === user?.id && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleSubmitForApproval(row.id)}
            >
              Submit
            </Button>
          )}
        </div>
      ),
    },
  ];

  async function handleApprove(id, status) {
    try {
      await api.patch(`/timesheets/${id}/approve`, { status });
      addToast(`Timesheet ${status.toLowerCase()}!`, 'success');
      loadData();
    } catch (error) {
      addToast('Failed to update timesheet', 'error');
    }
  }

  async function handleSubmitForApproval(id) {
    try {
      await api.patch(`/timesheets/${id}`, { status: 'SUBMITTED' });
      addToast('Timesheet submitted for approval!', 'success');
      loadData();
    } catch (error) {
      addToast('Failed to submit timesheet', 'error');
    }
  }

  function handleExport() {
    try {
      const filename = `timesheets-${new Date().toISOString().split('T')[0]}.csv`;
      exportTimesheetsToCSV(filteredTimesheets, filename);
      addToast('Timesheets exported successfully!', 'success');
    } catch (error) {
      addToast('Failed to export timesheets', 'error');
    }
  }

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
            {isManager ? 'Timesheet Approvals' : 'Timesheets'}
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            {isManager
              ? 'Review and approve timesheet entries from your project team members'
              : 'Track your time and manage timesheet entries'
            }
          </p>
        </div>
        {!isManager && (
          <Button onClick={() => setModalOpen(true)}>
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            Log Time
          </Button>
        )}
      </div>

      {/* Stats */}
      {!isManager && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          <Card padding={false} className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                  Total Hours
                </div>
                <div className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                  {totalHours.toFixed(1)}h
                </div>
              </div>
              <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </Card>

          <Card padding={false} className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                  This Week
                </div>
                <div className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                  {thisWeekHours.toFixed(1)}h
                </div>
              </div>
              <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
            </div>
          </Card>

          <Card padding={false} className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                  Billable Hours
                </div>
                <div className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                  {billableHours.toFixed(1)}h
                </div>
              </div>
              <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Filters */}
      {!isManager && (
        <Card>
          <CardContent className="p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
              <Select
                label="Status"
                value={filters.status}
                onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              >
                <option value="ALL">All Status</option>
                <option value="DRAFT">Draft</option>
                <option value="SUBMITTED">Submitted</option>
                <option value="APPROVED">Approved</option>
                <option value="REJECTED">Rejected</option>
              </Select>

              <Select
                label="Billable"
                value={filters.billable}
                onChange={(e) => setFilters({ ...filters, billable: e.target.value })}
              >
                <option value="ALL">All Types</option>
                <option value="TRUE">Billable</option>
                <option value="FALSE">Non-billable</option>
              </Select>

              <Select
                label="Project"
                value={filters.projectId}
                onChange={(e) => setFilters({ ...filters, projectId: e.target.value })}
              >
                <option value="ALL">All Projects</option>
                {projects.map(p => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </Select>

              <Input
                label="Start Date"
                type="date"
                value={filters.startDate}
                onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
              />

              <Input
                label="End Date"
                type="date"
                value={filters.endDate}
                onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
              />
            </div>

            {(filters.status !== 'ALL' || filters.billable !== 'ALL' || filters.projectId !== 'ALL' || filters.startDate || filters.endDate) && (
              <div className="mt-6 flex items-center gap-2">
                <span className="text-sm text-gray-600 dark:text-gray-400">
                  Showing {filteredTimesheets.length} of {timesheets.length} timesheets
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setFilters({
                    status: 'ALL',
                    billable: 'ALL',
                    projectId: 'ALL',
                    startDate: '',
                    endDate: ''
                  })}
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  Clear Filters
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}      {/* Timesheets Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>
              {isManager ? 'Pending Timesheet Approvals' : 'Time Entries'}
            </CardTitle>
            {!isManager && (
              <div className="flex gap-2">
                <Button variant="outline" size="sm">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                  </svg>
                  Filter
                </Button>
                <Button variant="outline" size="sm" onClick={handleExport}>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Export
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <Table
            columns={columns}
            data={isManager ? timesheets : filteredTimesheets}
            emptyMessage={isManager
              ? "No pending timesheet approvals for your projects."
              : "No time entries yet. Log your first hours to get started!"
            }
          />
        </CardContent>
      </Card>

      {/* Log Time Modal */}
      {!isManager && (
        <Modal
          isOpen={modalOpen}
          onClose={() => {
            setModalOpen(false);
            resetForm();
          }}
          title="Log Time"
          footer={
            <>
              <Button variant="ghost" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleSubmit}>Log Time</Button>
            </>
          }
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <Select
              label="Project"
              value={form.projectId}
              onChange={(e) => setForm({ ...form, projectId: e.target.value })}
              required
            >
              <option value="">Select a project</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </Select>

            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Date"
                type="date"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                required
              />

              <Input
                label="Hours"
                type="number"
                step="0.5"
                min="0.5"
                max="24"
                value={form.hours}
                onChange={(e) => setForm({ ...form, hours: e.target.value })}
                required
              />
            </div>

            <Checkbox
              label="Billable"
              checked={form.billable}
              onChange={(e) => setForm({ ...form, billable: e.target.checked })}
            />

            <Input
              label="Notes (optional)"
              placeholder="Add notes about this time entry"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </form>
        </Modal>
      )}
    </div>
  );
}
