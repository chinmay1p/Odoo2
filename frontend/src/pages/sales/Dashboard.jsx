import React, { useEffect, useState } from 'react';
import api from '../../api';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/Button.jsx';
import Card, { CardHeader, CardTitle, CardContent } from '../../components/Card.jsx';
import Badge from '../../components/Badge.jsx';

export default function SalesDashboard() {
  const navigate = useNavigate();
  const [kpis, setKpis] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [expenses, setExpenses] = useState([]);

  useEffect(() => {
    api.get('/financials/dashboard/kpis').then((r) => setKpis(r.data));
    api.get('/financials/invoices').then((r) => setInvoices(r.data.invoices));
    api.get('/expenses').then((r) => {
      // Filter for approved and billable expenses only
      const approvedBillable = (r.data.expenses || []).filter(
        e => e.status === 'APPROVED' && e.billable
      );
      setExpenses(approvedBillable);
    });
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Sales/Finance Dashboard</h1>
        <Button onClick={() => navigate('/financials')}>
          Go to Financials
        </Button>
      </div>

      {kpis && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Kpi title="Revenue (Month)" value={formatMoney(kpis.revenueMonthCents)} />
          <Kpi title="Receivables" value={formatMoney(kpis.receivablesCents)} />
          <Kpi title="Overdue" value={kpis.overdueInvoices} />
          <Kpi title="Vendor Bills" value={formatMoney(kpis.pendingVendorBillsCents)} />
        </div>
      )}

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
            <Badge variant="primary">
              {expenses.length} Ready
            </Badge>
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
                <div key={e.id} className="p-3 flex justify-between items-center hover:bg-gray-50 dark:hover:bg-gray-800">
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
                      ${(e.amountCents / 100).toFixed(2)}
                    </span>
                    <Badge variant="success">APPROVED</Badge>
                  </div>
                </div>
              ))
            )}
          </div>
          {expenses.length > 0 && (
            <div className="mt-4 text-center">
              <Button onClick={() => navigate('/financials')}>
                Create Invoices
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <section>
        <h2 className="font-semibold mb-2">Recent Invoices</h2>
        <div className="overflow-auto border rounded divide-y text-sm">
          {invoices.length === 0 ? (
            <div className="p-4 text-center text-gray-500">No invoices yet</div>
          ) : (
            invoices.map((i) => (
              <div key={i.id} className="p-2 flex justify-between">
                <span>{i.number}</span>
                <span>{i.status}</span>
                <span>{formatMoney(i.totalCents)}</span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

function Kpi({ title, value }) {
  return (
    <div className="p-4 bg-white dark:bg-gray-800 rounded shadow text-sm">
      <div className="text-gray-500 text-xs uppercase">{title}</div>
      <div className="text-lg font-semibold">{value}</div>
    </div>
  );
}

function formatMoney(cents) {
  return '₹' + (cents / 100).toFixed(2);
}
