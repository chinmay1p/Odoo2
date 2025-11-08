import React, { useEffect, useState } from 'react';
import api from '../../api';
import { useToast } from '../../components/Toast.jsx';
import Card, { CardHeader, CardTitle, CardContent } from '../../components/Card.jsx';
import StatCard from '../../components/StatCard.jsx';
import Table from '../../components/Table.jsx';
import Button from '../../components/Button.jsx';
import Modal from '../../components/Modal.jsx';
import Input from '../../components/Input.jsx';
import Badge from '../../components/Badge.jsx';
import LoadingSpinner from '../../components/LoadingSpinner.jsx';

export default function Financials() {
  const { addToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [salesOrders, setSalesOrders] = useState([]);
  const [vendorBills, setVendorBills] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [showSOModal, setShowSOModal] = useState(false);
  const [invoiceForm, setInvoiceForm] = useState({ number: '', totalCents: '', projectId: '' });
  const [soForm, setSOForm] = useState({ number: '', totalCents: '', projectId: '' });

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      const [kpisRes, invoicesRes, soRes, vbRes, expensesRes] = await Promise.all([
        api.get('/financials/dashboard/kpis'),
        api.get('/financials/invoices'),
        api.get('/financials/sales-orders'),
        api.get('/financials/vendor-bills'),
        api.get('/expenses'),
      ]);
      setKpis(kpisRes.data);
      setInvoices(invoicesRes.data.invoices || []);
      setSalesOrders(soRes.data.salesOrders || []);
      setVendorBills(vbRes.data.vendorBills || []);
      setExpenses(expensesRes.data.expenses || []);
    } catch (error) {
      addToast('Failed to load financial data', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleCreateInvoice(e) {
    e.preventDefault();
    try {
      await api.post('/financials/invoices', {
        ...invoiceForm,
        totalCents: parseInt(invoiceForm.totalCents) * 100
      });
      addToast('Invoice created successfully', 'success');
      setShowInvoiceModal(false);
      setInvoiceForm({ number: '', totalCents: '', projectId: '' });
      loadData();
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to create invoice', 'error');
    }
  }

  async function handleCreateSO(e) {
    e.preventDefault();
    try {
      await api.post('/financials/sales-orders', {
        ...soForm,
        totalCents: parseInt(soForm.totalCents) * 100
      });
      addToast('Sales order created successfully', 'success');
      setShowSOModal(false);
      setSOForm({ number: '', totalCents: '', projectId: '' });
      loadData();
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to create sales order', 'error');
    }
  }

  async function handlePostInvoice(id) {
    try {
      await api.post(`/financials/invoices/${id}/post`);
      addToast('Invoice posted', 'success');
      loadData();
    } catch (error) {
      addToast('Failed to post invoice', 'error');
    }
  }

  async function handlePayInvoice(id) {
    try {
      await api.post(`/financials/invoices/${id}/pay`);
      addToast('Invoice marked as paid', 'success');
      loadData();
    } catch (error) {
      addToast('Failed to mark invoice as paid', 'error');
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  const invoiceColumns = [
    {
      header: 'Invoice #',
      accessor: 'number',
      render: (row) => <span className="font-medium">{row.number}</span>,
    },
    {
      header: 'Status',
      accessor: 'status',
      render: (row) => (
        <Badge variant={
          row.status === 'PAID' ? 'success' :
          row.status === 'POSTED' ? 'warning' : 'default'
        }>
          {row.status}
        </Badge>
      ),
    },
    {
      header: 'Amount',
      accessor: 'totalCents',
      render: (row) => `₹${(row.totalCents / 100).toFixed(2)}`,
    },
    {
      header: 'Date',
      accessor: 'createdAt',
      render: (row) => new Date(row.createdAt).toLocaleDateString(),
    },
    {
      header: 'Actions',
      render: (row) => (
        <div className="flex gap-2">
          {row.status === 'DRAFT' && (
            <Button size="sm" variant="outline" onClick={() => handlePostInvoice(row.id)}>
              Post
            </Button>
          )}
          {row.status === 'POSTED' && (
            <Button size="sm" variant="outline" onClick={() => handlePayInvoice(row.id)}>
              Mark Paid
            </Button>
          )}
        </div>
      ),
    },
  ];

  const soColumns = [
    {
      header: 'SO #',
      accessor: 'number',
      render: (row) => <span className="font-medium">{row.number}</span>,
    },
    {
      header: 'Status',
      accessor: 'status',
      render: (row) => (
        <Badge variant={
          row.status === 'PAID' ? 'success' :
          row.status === 'POSTED' ? 'warning' : 'default'
        }>
          {row.status}
        </Badge>
      ),
    },
    {
      header: 'Amount',
      accessor: 'totalCents',
      render: (row) => `₹${(row.totalCents / 100).toFixed(2)}`,
    },
    {
      header: 'Date',
      accessor: 'createdAt',
      render: (row) => new Date(row.createdAt).toLocaleDateString(),
    },
  ];

  // Filter approved and billable expenses for invoice generation
  const billableExpenses = expenses.filter(e => e.status === 'APPROVED' && e.billable);

  const expenseColumns = [
    {
      header: 'Date',
      accessor: 'createdAt',
      render: (row) => new Date(row.createdAt).toLocaleDateString(),
    },
    {
      header: 'Employee',
      accessor: 'user',
      render: (row) => row.user?.name || 'N/A',
    },
    {
      header: 'Project',
      accessor: 'project',
      render: (row) => row.project?.title || 'N/A',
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
      header: 'Actions',
      render: (row) => (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setInvoiceForm({
              number: `INV-${Date.now()}`,
              totalCents: (row.amountCents / 100).toString(),
              projectId: row.projectId || ''
            });
            setShowInvoiceModal(true);
          }}
        >
          Generate Invoice
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            Financials
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Manage invoices, sales orders, and financial reports
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setShowSOModal(true)}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            New Sales Order
          </Button>
          <Button onClick={() => setShowInvoiceModal(true)}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            New Invoice
          </Button>
        </div>
      </div>

      {/* KPIs */}
      {kpis && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatCard
            title="Monthly Revenue"
            value={`₹${((kpis.revenueMonthCents || 0) / 100).toFixed(0)}`}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
            variant="success"
          />
          <StatCard
            title="Receivables"
            value={`₹${((kpis.receivablesCents || 0) / 100).toFixed(0)}`}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
            }
            variant="warning"
          />
          <StatCard
            title="Overdue Invoices"
            value={kpis.overdueInvoices || 0}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
            variant="danger"
          />
          <StatCard
            title="Pending Bills"
            value={`₹${((kpis.pendingVendorBillsCents || 0) / 100).toFixed(0)}`}
            icon={
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
              </svg>
            }
            variant="purple"
          />
        </div>
      )}

      {/* Invoices */}
      <Card>
        <CardHeader>
          <CardTitle>Invoices</CardTitle>
        </CardHeader>
        <CardContent>
          <Table
            columns={invoiceColumns}
            data={invoices}
            emptyMessage="No invoices yet"
          />
        </CardContent>
      </Card>

      {/* Sales Orders */}
      <Card>
        <CardHeader>
          <CardTitle>Sales Orders</CardTitle>
        </CardHeader>
        <CardContent>
          <Table
            columns={soColumns}
            data={salesOrders}
            emptyMessage="No sales orders yet"
          />
        </CardContent>
      </Card>

      {/* Billable Expenses */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Billable Expenses</CardTitle>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                Approved expenses ready for invoicing
              </p>
            </div>
            <Badge variant="primary">
              {billableExpenses.length} Ready
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          <Table
            columns={expenseColumns}
            data={billableExpenses}
            emptyMessage="No billable expenses to invoice"
          />
        </CardContent>
      </Card>

      {/* Create Invoice Modal */}
      <Modal
        isOpen={showInvoiceModal}
        onClose={() => setShowInvoiceModal(false)}
        title="Create Invoice"
      >
        <form onSubmit={handleCreateInvoice} className="space-y-4">
          <Input
            label="Invoice Number"
            value={invoiceForm.number}
            onChange={(e) => setInvoiceForm({ ...invoiceForm, number: e.target.value })}
            required
            placeholder="INV-001"
          />
          <Input
            label="Amount (₹)"
            type="number"
            step="0.01"
            value={invoiceForm.totalCents}
            onChange={(e) => setInvoiceForm({ ...invoiceForm, totalCents: e.target.value })}
            required
            placeholder="1000.00"
          />
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={() => setShowInvoiceModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Invoice</Button>
          </div>
        </form>
      </Modal>

      {/* Create Sales Order Modal */}
      <Modal
        isOpen={showSOModal}
        onClose={() => setShowSOModal(false)}
        title="Create Sales Order"
      >
        <form onSubmit={handleCreateSO} className="space-y-4">
          <Input
            label="Sales Order Number"
            value={soForm.number}
            onChange={(e) => setSOForm({ ...soForm, number: e.target.value })}
            required
            placeholder="SO-001"
          />
          <Input
            label="Amount (₹)"
            type="number"
            step="0.01"
            value={soForm.totalCents}
            onChange={(e) => setSOForm({ ...soForm, totalCents: e.target.value })}
            required
            placeholder="1000.00"
          />
          <div className="flex justify-end gap-3 pt-4">
            <Button type="button" variant="outline" onClick={() => setShowSOModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Sales Order</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
