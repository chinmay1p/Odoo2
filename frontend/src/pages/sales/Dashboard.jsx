import React, { useEffect, useState } from 'react';
import api from '../../api';

export default function SalesDashboard() {
  const [kpis, setKpis] = useState(null);
  const [invoices, setInvoices] = useState([]);
  useEffect(() => {
    api.get('/financials/dashboard/kpis').then((r) => setKpis(r.data));
    api.get('/financials/invoices').then((r) => setInvoices(r.data.invoices));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Sales/Finance Dashboard</h1>
      {kpis && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Kpi title="Revenue (Month)" value={formatMoney(kpis.revenueMonthCents)} />
          <Kpi title="Receivables" value={formatMoney(kpis.receivablesCents)} />
          <Kpi title="Overdue" value={kpis.overdueInvoices} />
          <Kpi title="Vendor Bills" value={formatMoney(kpis.pendingVendorBillsCents)} />
        </div>
      )}
      <section>
        <h2 className="font-semibold mb-2">Recent Invoices</h2>
        <div className="overflow-auto border rounded divide-y text-sm">
          {invoices.map((i) => (
            <div key={i.id} className="p-2 flex justify-between">
              <span>{i.number}</span>
              <span>{i.status}</span>
              <span>{formatMoney(i.totalCents)}</span>
            </div>
          ))}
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
