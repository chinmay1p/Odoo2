import React, { useEffect, useState } from 'react';
import api from '../../api';
import { useWebsocket } from '../../hooks/useWebsocket';
import { useAuth } from '../../contexts/AuthContext.jsx';

export default function ManagerDashboard() {
  const { user } = useAuth();
  const [projects, setProjects] = useState([]);
  const [kpis, setKpis] = useState(null);
  const [events, setEvents] = useState([]);

  useEffect(() => {
    api.get('/projects').then((r) => setProjects(r.data.projects));
    api.get('/financials/dashboard/kpis').then((r) => setKpis(r.data));
  }, []);

  useWebsocket([{ userId: user?.id }], (msg) => {
    setEvents((e) => [msg, ...e.slice(0, 19)]);
    if (msg.type === 'project_progress') {
      api.get('/projects').then((r) => setProjects(r.data.projects));
    }
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Manager Dashboard</h1>
      {kpis && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Kpi title="Revenue (Month)" value={formatMoney(kpis.revenueMonthCents)} />
          <Kpi title="Receivables" value={formatMoney(kpis.receivablesCents)} />
          <Kpi title="Overdue Invoices" value={kpis.overdueInvoices} />
          <Kpi title="Vendor Bills" value={formatMoney(kpis.pendingVendorBillsCents)} />
        </div>
      )}
      <section>
        <h2 className="font-semibold mb-2">Projects</h2>
        <div className="overflow-auto border rounded divide-y">
          {projects.map((p) => (
            <div key={p.id} className="p-2 flex justify-between text-sm">
              <span className="font-medium">{p.title}</span>
              <span>{p.status}</span>
              <span>Tasks: {p._count.tasks}</span>
            </div>
          ))}
        </div>
      </section>
      <section>
        <h2 className="font-semibold mb-2">Live Events</h2>
        <ul className="text-xs space-y-1 max-h-40 overflow-auto border p-2 rounded bg-white dark:bg-gray-800">
          {events.map((e, i) => (
            <li key={i}>{e.type} {e.taskId || e.timesheetId || e.expenseId || ''} {e.status || ''}</li>
          ))}
        </ul>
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
