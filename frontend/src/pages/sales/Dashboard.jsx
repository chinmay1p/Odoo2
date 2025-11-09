import React, { useEffect, useState } from 'react';
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import api from '../../api';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/Button.jsx';
import Card, { CardHeader, CardTitle, CardContent } from '../../components/Card.jsx';
import Badge from '../../components/Badge.jsx';
import LoadingSpinner from '../../components/LoadingSpinner.jsx';
import { useToast } from '../../components/Toast.jsx';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export default function SalesDashboard() {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [kpis, setKpis] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);

  // Chart data
  const [monthlyRevenue, setMonthlyRevenue] = useState([]);
  const [revenueByClient, setRevenueByClient] = useState([]);
  const [invoiceStatus, setInvoiceStatus] = useState([]);
  const [salesPipeline, setSalesPipeline] = useState([]);
  const [revenueVsExpenses, setRevenueVsExpenses] = useState([]);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      const [
        kpisRes,
        invoicesRes,
        expensesRes,
        monthlyRevenueRes,
        revenueByClientRes,
        invoiceStatusRes,
        salesPipelineRes,
        revenueVsExpensesRes,
      ] = await Promise.all([
        api.get('/financials/dashboard/kpis'),
        api.get('/financials/invoices'),
        api.get('/expenses'),
        api.get('/financials/analytics/monthly-revenue'),
        api.get('/financials/analytics/revenue-by-client'),
        api.get('/financials/analytics/invoice-status'),
        api.get('/financials/analytics/sales-pipeline'),
        api.get('/financials/analytics/revenue-vs-expenses'),
      ]);

      setKpis(kpisRes.data);
      setInvoices(invoicesRes.data.invoices || []);
      const approvedBillable = (expensesRes.data.expenses || []).filter(
        (e) => e.status === 'APPROVED' && e.billable
      );
      setExpenses(approvedBillable);
      setMonthlyRevenue(monthlyRevenueRes.data.data || []);
      setRevenueByClient(revenueByClientRes.data.data || []);
      setInvoiceStatus(invoiceStatusRes.data.data || []);
      setSalesPipeline(salesPipelineRes.data.data || []);
      setRevenueVsExpenses(revenueVsExpensesRes.data.data || []);
    } catch (error) {
      addToast('Failed to load dashboard data', 'error');
      console.error('Error loading data:', error);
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

  return (
    <div className="space-y-6 animate-fadeIn max-w-[1600px] mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">Sales Dashboard</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Comprehensive sales analytics and insights
          </p>
        </div>
        <Button onClick={() => navigate('/financials')}>Go to Financials</Button>
      </div>

      {/* KPIs */}
      {kpis && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          <KpiCard
            title="Monthly Revenue"
            value={formatMoney(kpis.revenueMonthCents)}
            trend="up"
            subtitle="This month"
          />
          <KpiCard
            title="Receivables"
            value={formatMoney(kpis.receivablesCents)}
            trend="neutral"
            subtitle="Outstanding invoices"
          />
          <KpiCard
            title="Overdue Invoices"
            value={kpis.overdueInvoices}
            trend={kpis.overdueInvoices > 0 ? 'down' : 'neutral'}
            subtitle="Past 30 days"
          />
          <KpiCard
            title="Pending Bills"
            value={formatMoney(kpis.pendingVendorBillsCents)}
            trend="neutral"
            subtitle="Vendor bills"
          />
        </div>
      )}

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Revenue Trend */}
        <Card>
          <CardHeader>
            <CardTitle>Monthly Revenue Trend</CardTitle>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Last 12 months revenue
            </p>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={monthlyRevenue}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis tickFormatter={(value) => formatMoneyShort(value)} />
                <Tooltip formatter={(value) => formatMoney(value)} />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  name="Revenue"
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Revenue by Client */}
        <Card>
          <CardHeader>
            <CardTitle>Top Clients by Revenue</CardTitle>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Last 12 months
            </p>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={revenueByClient}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="client" angle={-45} textAnchor="end" height={100} />
                <YAxis tickFormatter={(value) => formatMoneyShort(value)} />
                <Tooltip formatter={(value) => formatMoney(value)} />
                <Bar dataKey="revenue" fill="#10b981" name="Revenue" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Invoice Status Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>Invoice Status Breakdown</CardTitle>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Distribution by status
            </p>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={invoiceStatus}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ status, percent }) => `${status} ${(percent * 100).toFixed(0)}%`}
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="count"
                >
                  {invoiceStatus.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-4 space-y-2">
              {invoiceStatus.map((item, index) => (
                <div key={item.status} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded"
                      style={{ backgroundColor: COLORS[index % COLORS.length] }}
                    />
                    <span className="font-medium">{item.status}</span>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold">{formatMoney(item.amount)}</div>
                    <div className="text-gray-500">{item.count} invoices</div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Sales Pipeline */}
        <Card>
          <CardHeader>
            <CardTitle>Sales Pipeline</CardTitle>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Sales orders by status
            </p>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={salesPipeline}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="status" />
                <YAxis tickFormatter={(value) => formatMoneyShort(value)} />
                <Tooltip formatter={(value) => formatMoney(value)} />
                <Bar dataKey="amount" fill="#8b5cf6" name="Amount" />
              </BarChart>
            </ResponsiveContainer>
            <div className="mt-4 space-y-2">
              {salesPipeline.map((item) => (
                <div key={item.status} className="flex items-center justify-between text-sm">
                  <span className="font-medium">{item.status}</span>
                  <div className="text-right">
                    <div className="font-semibold">{formatMoney(item.amount)}</div>
                    <div className="text-gray-500">{item.count} orders</div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Revenue vs Expenses */}
      <Card>
        <CardHeader>
          <CardTitle>Revenue vs Expenses</CardTitle>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Last 6 months comparison
          </p>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={revenueVsExpenses}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis tickFormatter={(value) => formatMoneyShort(value)} />
              <Tooltip formatter={(value) => formatMoney(value)} />
              <Legend />
              <Bar dataKey="revenue" fill="#10b981" name="Revenue" />
              <Bar dataKey="expenses" fill="#ef4444" name="Expenses" />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Approved Expenses Ready for Invoicing */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Approved Expenses - Ready for Invoicing</CardTitle>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                Billable expenses approved by managers
              </p>
            </div>
            <Badge variant="primary">{expenses.length} Ready</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-auto border rounded divide-y text-sm">
            {expenses.length === 0 ? (
              <div className="p-4 text-center text-gray-500">
                No approved expenses waiting for invoicing
              </div>
            ) : (
              expenses.map((e) => (
                <div
                  key={e.id}
                  className="p-3 flex justify-between items-center hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  <div className="flex-1">
                    <div className="font-medium text-gray-900 dark:text-gray-100">
                      {e.description || 'No description'}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      {e.project?.title || 'No project'} • {e.user?.name || 'N/A'}
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-semibold text-gray-900 dark:text-gray-100">
                      ₹{(e.amountCents / 100).toFixed(2)}
                    </span>
                    <Badge variant="success">APPROVED</Badge>
                  </div>
                </div>
              ))
            )}
          </div>
          {expenses.length > 0 && (
            <div className="mt-4 text-center">
              <Button onClick={() => navigate('/financials')}>Create Invoices</Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Invoices */}
      <Card>
        <CardHeader>
          <CardTitle>Recent Invoices</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-auto border rounded divide-y text-sm">
            {invoices.length === 0 ? (
              <div className="p-4 text-center text-gray-500">No invoices yet</div>
            ) : (
              invoices.slice(0, 10).map((i) => (
                <div key={i.id} className="p-3 flex justify-between items-center hover:bg-gray-50 dark:hover:bg-gray-800">
                  <div>
                    <div className="font-medium text-gray-900 dark:text-gray-100">{i.number}</div>
                    <div className="text-xs text-gray-500 mt-1">
                      {i.project?.title || 'No project'}
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-semibold text-gray-900 dark:text-gray-100">
                      {formatMoney(i.totalCents)}
                    </span>
                    <Badge variant={getStatusVariant(i.status)}>{i.status}</Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function KpiCard({ title, value, trend, subtitle }) {
  const trendColors = {
    up: 'text-green-600 dark:text-green-400',
    down: 'text-red-600 dark:text-red-400',
    neutral: 'text-gray-600 dark:text-gray-400',
  };

  return (
    <Card>
      <CardContent className="p-6">
        <div className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">{title}</div>
        <div className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-2">{value}</div>
        <div className={`text-sm ${trendColors[trend]}`}>{subtitle}</div>
      </CardContent>
    </Card>
  );
}

function formatMoney(cents) {
  return '₹' + (cents / 100).toFixed(2);
}

function formatMoneyShort(cents) {
  const amount = cents / 100;
  if (amount >= 1000000) {
    return '₹' + (amount / 1000000).toFixed(1) + 'M';
  } else if (amount >= 1000) {
    return '₹' + (amount / 1000).toFixed(1) + 'K';
  }
  return '₹' + amount.toFixed(0);
}

function getStatusVariant(status) {
  const variants = {
    DRAFT: 'secondary',
    POSTED: 'warning',
    PAID: 'success',
    CANCELLED: 'danger',
  };
  return variants[status] || 'secondary';
}
