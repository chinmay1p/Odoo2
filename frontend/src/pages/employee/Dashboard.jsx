import React, { useEffect, useState } from 'react';
import api from '../../api';
import { useAuth } from '../../contexts/AuthContext.jsx';

export default function EmployeeDashboard() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [hours, setHours] = useState(0);

  useEffect(() => {
    // Load my projects then tasks
    api.get('/projects').then(async (r) => {
      const memberProjects = r.data.projects;
      if (memberProjects[0]) {
        const t = await api.get(`/tasks/project/${memberProjects[0].id}`);
        setTasks(t.data.tasks.filter((x) => x.assignee?.id === user.id));
      }
    });
    api.get('/timesheets').then((r) => setHours(r.data.timesheets.reduce((a, t) => a + t.hours, 0)));
  }, [user?.id]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">My Dashboard</h1>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Kpi title="My Tasks" value={tasks.length} />
        <Kpi title="Hours Logged" value={hours} />
      </div>
      <section>
        <h2 className="font-semibold mb-2">My Tasks</h2>
        <div className="overflow-auto border rounded divide-y text-sm">
          {tasks.map((t) => (
            <div key={t.id} className="p-2 flex justify-between">
              <span>{t.title}</span>
              <span className="text-xs">{t.state}</span>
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
