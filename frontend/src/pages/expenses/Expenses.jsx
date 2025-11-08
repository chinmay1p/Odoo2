import React, { useEffect, useState } from 'react';
import api from '../../api';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useToast } from '../../components/Toast.jsx';
import Card, { CardHeader, CardTitle, CardContent } from '../../components/Card.jsx';
import Button from '../../components/Button.jsx';
import Input, { Select, Textarea, Checkbox } from '../../components/Input.jsx';
import Modal from '../../components/Modal.jsx';
import Table from '../../components/Table.jsx';
import { StatusBadge } from '../../components/Badge.jsx';
import LoadingSpinner from '../../components/LoadingSpinner.jsx';

export default function Expenses() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [expenses, setExpenses] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    projectId: '',
    description: '',
    amountCents: '',
    billable: false,
    receipt: null
  });

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      const [expensesRes, projectsRes] = await Promise.all([
        api.get('/expenses'),
        api.get('/projects')
      ]);
      setExpenses(expensesRes.data.expenses || []);
      setProjects(projectsRes.data.projects || []);
    } catch (error) {
      addToast('Failed to load expenses', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      const formData = new FormData();
      formData.append('projectId', form.projectId);
      formData.append('description', form.description);
      formData.append('amountCents', parseInt(parseFloat(form.amountCents) * 100));
      formData.append('billable', form.billable);
      if (form.receipt) {
        formData.append('receipt', form.receipt);
      }

      await api.post('/expenses', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      addToast('Expense submitted!', 'success');
      setModalOpen(false);
      resetForm();
      loadData();
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to submit expense', 'error');
    }
  }

  function resetForm() {
    setForm({
      projectId: '',
      description: '',
      amountCents: '',
      billable: false,
      receipt: null
    });
  }

  const canApprove = ['ADMIN', 'MANAGER'].includes(user?.role);
  const canMarkPaid = ['ADMIN', 'SALES'].includes(user?.role);
  const canCreateExpense = ['MEMBER', 'ADMIN'].includes(user?.role); // Only employees and admins can create expenses

  const totalAmount = expenses.reduce((sum, e) => sum + e.amountCents, 0);
  const pendingAmount = expenses
    .filter(e => e.status === 'SUBMITTED')
    .reduce((sum, e) => sum + e.amountCents, 0);
  const approvedAmount = expenses
    .filter(e => e.status === 'APPROVED' || e.status === 'REIMBURSED')
    .reduce((sum, e) => sum + e.amountCents, 0);

  const columns = [
    {
      header: 'Date',
      accessor: 'createdAt',
      render: (row) => new Date(row.createdAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      }),
    },
    {
      header: 'Description',
      render: (row) => (
        <div>
          <div className="font-medium text-gray-900 dark:text-gray-100">
            {row.description || 'No description'}
          </div>
          {row.project && (
            <div className="text-sm text-gray-500 dark:text-gray-400">
              {row.project.title}
            </div>
          )}
        </div>
      ),
    },
    {
      header: 'Amount',
      accessor: 'amountCents',
      render: (row) => (
        <span className="font-semibold text-gray-900 dark:text-gray-100">
          ₹{(row.amountCents / 100).toFixed(2)}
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
    {
      header: 'Receipt',
      render: (row) => (
        row.receiptPath ? (
          <a
            href={`${import.meta.env.VITE_API_URL || 'http://localhost:4000'}${row.receiptPath}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 dark:text-blue-400 hover:underline text-sm"
          >
            View
          </a>
        ) : (
          <span className="text-gray-400">—</span>
        )
      ),
    },
    {
      header: 'Actions',
      render: (row) => (
        <div className="flex gap-2">
          {canApprove && row.status === 'SUBMITTED' && (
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
          {row.status === 'DRAFT' && row.userId === user?.id && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleSubmitForApproval(row.id)}
            >
              Submit
            </Button>
          )}
          {canMarkPaid && row.status === 'APPROVED' && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => handleApprove(row.id, 'REIMBURSED')}
            >
              Mark Paid
            </Button>
          )}
        </div>
      ),
    },
  ];

  async function handleApprove(id, status) {
    try {
      await api.patch(`/expenses/${id}/approve`, { status });
      addToast(`Expense ${status.toLowerCase()}!`, 'success');
      loadData();
    } catch (error) {
      addToast('Failed to update expense', 'error');
    }
  }

  async function handleSubmitForApproval(id) {
    try {
      await api.patch(`/expenses/${id}`, { status: 'SUBMITTED' });
      addToast('Expense submitted for approval!', 'success');
      loadData();
    } catch (error) {
      addToast('Failed to submit expense', 'error');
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
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            Expenses
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            {canCreateExpense
              ? 'Submit expenses for approval and reimbursement'
              : 'Review and approve expense claims from team members'
            }
          </p>
        </div>
        {canCreateExpense && (
          <Button onClick={() => setModalOpen(true)}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            New Expense
          </Button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card padding={false} className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                Total Expenses
              </div>
              <div className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                ₹{(totalAmount / 100).toFixed(2)}
              </div>
            </div>
            <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </Card>

        <Card padding={false} className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                Pending Approval
              </div>
              <div className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                ₹{(pendingAmount / 100).toFixed(2)}
              </div>
            </div>
            <div className="w-12 h-12 bg-yellow-100 dark:bg-yellow-900/30 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-yellow-600 dark:text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </Card>

        <Card padding={false} className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                Approved
              </div>
              <div className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                ₹{(approvedAmount / 100).toFixed(2)}
              </div>
            </div>
            <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </Card>
      </div>

      {/* Expenses Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Expense Claims</CardTitle>
            <div className="flex gap-2">
              <Button variant="outline" size="sm">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                </svg>
                Filter
              </Button>
              <Button variant="outline" size="sm">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Export
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table
            columns={columns}
            data={expenses}
            emptyMessage="No expenses yet. Submit your first expense claim to get started!"
          />
        </CardContent>
      </Card>

      {/* Submit Expense Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          resetForm();
        }}
        title="Submit Expense"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit}>Submit Expense</Button>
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

          <Textarea
            label="Description"
            placeholder="Describe the expense"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            required
            rows={3}
          />

          <Input
            label="Amount (₹)"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            value={form.amountCents}
            onChange={(e) => setForm({ ...form, amountCents: e.target.value })}
            required
          />

          <Checkbox
            label="Billable to client"
            checked={form.billable}
            onChange={(e) => setForm({ ...form, billable: e.target.checked })}
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Receipt / Invoice
            </label>
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={(e) => setForm({ ...form, receipt: e.target.files[0] })}
              className="block w-full text-sm text-gray-900 dark:text-gray-100
                bg-gray-50 dark:bg-gray-900 rounded-lg border border-gray-300 dark:border-gray-600
                cursor-pointer focus:outline-none file:mr-4 file:py-2 file:px-4
                file:rounded-lg file:border-0 file:text-sm file:font-medium
                file:bg-blue-50 file:text-blue-700 dark:file:bg-blue-900/30 dark:file:text-blue-400
                hover:file:bg-blue-100 dark:hover:file:bg-blue-900/50"
            />
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              PNG, JPG, or PDF (MAX. 5MB)
            </p>
          </div>
        </form>
      </Modal>
    </div>
  );
}
