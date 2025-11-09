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
    <div className="space-y-6 animate-fadeIn max-w-[1600px] mx-auto">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">My Dashboard</h1>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        <Kpi title="My Tasks" value={tasks.length} />
        <Kpi title="Hours Logged" value={hours} />
      </div>
      <section>
        <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100 mb-4">My Tasks</h2>
        <div className="overflow-auto border border-gray-200 dark:border-gray-700 rounded-lg divide-y divide-gray-200 dark:divide-gray-700 text-sm bg-white dark:bg-gray-800">
          {tasks.map((t) => (
            <div key={t.id} className="p-4 flex justify-between items-center hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
              <span className="font-medium text-gray-900 dark:text-gray-100">{t.title}</span>
              <span className="text-xs px-2 py-1 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300">{t.state}</span>
            </div>
          ))}
          {tasks.length === 0 && (
            <div className="p-8 text-center text-gray-500 dark:text-gray-400">
              No tasks assigned yet
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function Kpi({ title, value }) {
  return (
    <div className="p-6 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
      <div className="text-gray-600 dark:text-gray-400 text-sm font-medium mb-2">{title}</div>
      <div className="text-3xl font-bold text-gray-900 dark:text-gray-100">{value}</div>
    </div>
  );
}
