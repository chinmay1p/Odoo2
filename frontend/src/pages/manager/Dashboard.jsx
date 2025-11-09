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
  AreaChart,
  Area,
} from 'recharts';
import api from '../../api';
import { useWebsocket } from '../../hooks/useWebsocket';
import { useAuth } from '../../contexts/AuthContext.jsx';
import Card, { CardHeader, CardTitle, CardContent } from '../../components/Card.jsx';
import Badge from '../../components/Badge.jsx';
import LoadingSpinner from '../../components/LoadingSpinner.jsx';
import { useToast } from '../../components/Toast.jsx';
import Button from '../../components/Button.jsx';
import { useNavigate } from 'react-router-dom';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];
const PRIORITY_COLORS = {
  LOW: '#10b981',
  MEDIUM: '#3b82f6',
  HIGH: '#f59e0b',
  URGENT: '#ef4444',
};

export default function ManagerDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { addToast } = useToast();
  const [kpis, setKpis] = useState(null);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [events, setEvents] = useState([]);

  // Chart data
  const [projectsByStatus, setProjectsByStatus] = useState([]);
  const [tasksByState, setTasksByState] = useState([]);
  const [tasksByPriority, setTasksByPriority] = useState([]);
  const [teamPerformance, setTeamPerformance] = useState([]);
  const [monthlyHours, setMonthlyHours] = useState([]);
  const [projectProgress, setProjectProgress] = useState([]);
  const [topProjects, setTopProjects] = useState([]);
  const [pendingApprovals, setPendingApprovals] = useState({ timesheets: [], expenses: [] });

  useEffect(() => {
    loadData();
  }, []);

  useWebsocket([{ userId: user?.id }], (msg) => {
    setEvents((e) => [msg, ...e.slice(0, 19)]);
    if (msg.type === 'project_progress' || msg.type === 'task_update') {
      loadData();
    }
  });

  async function loadData() {
    try {
      setLoading(true);
      const [
        kpisRes,
        projectsRes,
        projectsByStatusRes,
        tasksByStateRes,
        tasksByPriorityRes,
        teamPerformanceRes,
        monthlyHoursRes,
        projectProgressRes,
        topProjectsRes,
        pendingApprovalsRes,
      ] = await Promise.all([
        api.get('/manager/dashboard/kpis'),
        api.get('/projects'),
        api.get('/manager/analytics/projects-by-status'),
        api.get('/manager/analytics/tasks-by-state'),
        api.get('/manager/analytics/tasks-by-priority'),
        api.get('/manager/analytics/team-performance'),
        api.get('/manager/analytics/monthly-hours'),
        api.get('/manager/analytics/project-progress'),
        api.get('/manager/analytics/top-projects'),
        api.get('/manager/analytics/pending-approvals'),
      ]);

      setKpis(kpisRes.data);
      setProjects(projectsRes.data.projects || []);
      setProjectsByStatus(projectsByStatusRes.data.data || []);
      setTasksByState(tasksByStateRes.data.data || []);
      setTasksByPriority(tasksByPriorityRes.data.data || []);
      setTeamPerformance(teamPerformanceRes.data.data || []);
      setMonthlyHours(monthlyHoursRes.data.data || []);
      setProjectProgress(projectProgressRes.data.data || []);
      setTopProjects(topProjectsRes.data.data || []);
      setPendingApprovals(pendingApprovalsRes.data || { timesheets: [], expenses: [] });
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

  const completionRate =
    kpis && kpis.totalTasks > 0
      ? ((kpis.completedTasks / kpis.totalTasks) * 100).toFixed(1)
      : 0;

  return (
    <div className="space-y-6 animate-fadeIn max-w-[1600px] mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            Manager Dashboard
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Project management insights and team performance
          </p>
        </div>
      </div>

      {/* KPIs */}
      {kpis && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          <KpiCard
            title="Total Projects"
            value={kpis.totalProjects}
            subtitle={`${kpis.activeProjects} active`}
            trend="neutral"
          />
          <KpiCard
            title="Tasks"
            value={kpis.totalTasks}
            subtitle={`${kpis.completedTasks} completed (${completionRate}%)`}
            trend="neutral"
          />
          <KpiCard
            title="Team Members"
            value={kpis.teamMembers}
            subtitle="Across all projects"
            trend="neutral"
          />
          <KpiCard
            title="Total Budget"
            value={formatMoney(kpis.totalBudgetCents)}
            subtitle="All projects"
            trend="neutral"
          />
        </div>
      )}

      {/* Pending Approvals Alert */}
      {(pendingApprovals.timesheets.length > 0 || pendingApprovals.expenses.length > 0) && (
        <Card className="border-yellow-200 dark:border-yellow-800 bg-yellow-50 dark:bg-yellow-900/20">
          <CardHeader>
            <CardTitle className="text-yellow-800 dark:text-yellow-200">
              Pending Approvals
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {pendingApprovals.timesheets.length > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-yellow-700 dark:text-yellow-300">
                    {pendingApprovals.timesheets.length} timesheet(s) pending approval
                  </span>
                  <Button
                    size="sm"
                    onClick={() => navigate('/dashboard/timesheets')}
                    variant="outline"
                  >
                    Review
                  </Button>
                </div>
              )}
              {pendingApprovals.expenses.length > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-yellow-700 dark:text-yellow-300">
                    {pendingApprovals.expenses.length} expense(s) pending approval
                  </span>
                  <Button
                    size="sm"
                    onClick={() => navigate('/expenses')}
                    variant="outline"
                  >
                    Review
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Projects by Status */}
        <Card>
          <CardHeader>
            <CardTitle>Projects by Status</CardTitle>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Distribution of project statuses
            </p>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={projectsByStatus}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ status, percent }) =>
                    `${status} ${(percent * 100).toFixed(0)}%`
                  }
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="count"
                >
                  {projectsByStatus.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={COLORS[index % COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-4 space-y-2">
              {projectsByStatus.map((item, index) => (
                <div
                  key={item.status}
                  className="flex items-center justify-between text-sm"
                >
                  <div className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded"
                      style={{
                        backgroundColor: COLORS[index % COLORS.length],
                      }}
                    />
                    <span className="font-medium">{item.status}</span>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold">{item.count} projects</div>
                    <div className="text-gray-500">
                      {formatMoney(item.budget)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Tasks by State */}
        <Card>
          <CardHeader>
            <CardTitle>Tasks by State</CardTitle>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Task distribution across states
            </p>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={tasksByState}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="state" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" fill="#3b82f6" name="Tasks" />
              </BarChart>
            </ResponsiveContainer>
            <div className="mt-4 space-y-2">
              {tasksByState.map((item) => (
                <div
                  key={item.state}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="font-medium">{item.state}</span>
                  <span className="font-semibold">{item.count} tasks</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tasks by Priority */}
        <Card>
          <CardHeader>
            <CardTitle>Tasks by Priority</CardTitle>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Priority distribution
            </p>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={tasksByPriority}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="priority" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="count" name="Tasks">
                  {tasksByPriority.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={PRIORITY_COLORS[entry.priority] || COLORS[index % COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
            <div className="mt-4 space-y-2">
              {tasksByPriority.map((item) => (
                <div
                  key={item.priority}
                  className="flex items-center justify-between text-sm"
                >
                  <div className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded"
                      style={{
                        backgroundColor:
                          PRIORITY_COLORS[item.priority] || '#3b82f6',
                      }}
                    />
                    <span className="font-medium">{item.priority}</span>
                  </div>
                  <span className="font-semibold">{item.count} tasks</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Team Performance */}
        <Card>
          <CardHeader>
            <CardTitle>Team Performance</CardTitle>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Hours logged by team member (last 30 days)
            </p>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={teamPerformance}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="name"
                  angle={-45}
                  textAnchor="end"
                  height={100}
                />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="hours" fill="#10b981" name="Total Hours" />
                <Bar
                  dataKey="billableHours"
                  fill="#3b82f6"
                  name="Billable Hours"
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 3 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Hours */}
        <Card>
          <CardHeader>
            <CardTitle>Monthly Hours Logged</CardTitle>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Last 6 months
            </p>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={monthlyHours}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="totalHours"
                  stackId="1"
                  stroke="#3b82f6"
                  fill="#3b82f6"
                  name="Total Hours"
                />
                <Area
                  type="monotone"
                  dataKey="billableHours"
                  stackId="2"
                  stroke="#10b981"
                  fill="#10b981"
                  name="Billable Hours"
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Project Progress */}
        <Card>
          <CardHeader>
            <CardTitle>Project Progress</CardTitle>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              Tasks created vs completed (last 6 months)
            </p>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={projectProgress}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="created"
                  stroke="#3b82f6"
                  strokeWidth={2}
                  name="Tasks Created"
                />
                <Line
                  type="monotone"
                  dataKey="completed"
                  stroke="#10b981"
                  strokeWidth={2}
                  name="Tasks Completed"
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Top Projects */}
      <Card>
        <CardHeader>
          <CardTitle>Top Projects</CardTitle>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Projects with most tasks
          </p>
        </CardHeader>
        <CardContent>
          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 dark:border-gray-700">
                  <th className="text-left p-2 font-medium">Project</th>
                  <th className="text-left p-2 font-medium">Client</th>
                  <th className="text-center p-2 font-medium">Tasks</th>
                  <th className="text-center p-2 font-medium">Members</th>
                  <th className="text-center p-2 font-medium">Status</th>
                  <th className="text-right p-2 font-medium">Budget</th>
                </tr>
              </thead>
              <tbody>
                {topProjects.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-4 text-center text-gray-500">
                      No projects found
                    </td>
                  </tr>
                ) : (
                  topProjects.map((project) => (
                    <tr
                      key={project.title}
                      className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-800"
                    >
                      <td className="p-2 font-medium">{project.title}</td>
                      <td className="p-2 text-gray-600 dark:text-gray-400">
                        {project.client}
                      </td>
                      <td className="p-2 text-center">{project.taskCount}</td>
                      <td className="p-2 text-center">{project.memberCount}</td>
                      <td className="p-2 text-center">
                        <Badge variant={getStatusVariant(project.status)}>
                          {project.status}
                        </Badge>
                      </td>
                      <td className="p-2 text-right font-medium">
                        {formatMoney(project.budget)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Recent Projects */}
      <Card>
        <CardHeader>
          <CardTitle>My Projects</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-auto border rounded divide-y text-sm">
            {projects.length === 0 ? (
              <div className="p-4 text-center text-gray-500">No projects found</div>
            ) : (
              projects.slice(0, 10).map((p) => (
                <div
                  key={p.id}
                  className="p-3 flex justify-between items-center hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  <div className="flex-1">
                    <div className="font-medium text-gray-900 dark:text-gray-100">
                      {p.title}
                    </div>
                    <div className="text-xs text-gray-500 mt-1">
                      {p.client || 'No client'} • {p._count.tasks} tasks •{' '}
                      {p._count.members} members
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <Badge variant={getStatusVariant(p.status)}>
                      {p.status}
                    </Badge>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => navigate(`/dashboard/tasks/${p.id}`)}
                    >
                      View
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Live Events */}
      <Card>
        <CardHeader>
          <CardTitle>Live Events</CardTitle>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Real-time project updates
          </p>
        </CardHeader>
        <CardContent>
          <div className="max-h-40 overflow-auto space-y-1 text-xs">
            {events.length === 0 ? (
              <div className="text-gray-500 text-center p-2">
                No recent events
              </div>
            ) : (
              events.map((e, i) => (
                <div
                  key={i}
                  className="p-2 bg-gray-50 dark:bg-gray-800 rounded text-xs"
                >
                  <span className="font-medium">{e.type}</span>
                  {e.taskId && <span> Task: {e.taskId}</span>}
                  {e.timesheetId && <span> Timesheet: {e.timesheetId}</span>}
                  {e.expenseId && <span> Expense: {e.expenseId}</span>}
                  {e.status && <span> Status: {e.status}</span>}
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function KpiCard({ title, value, subtitle, trend }) {
  const trendColors = {
    up: 'text-green-600 dark:text-green-400',
    down: 'text-red-600 dark:text-red-400',
    neutral: 'text-gray-600 dark:text-gray-400',
  };

  return (
    <Card>
      <CardContent className="p-6">
        <div className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">
          {title}
        </div>
        <div className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-2">
          {value}
        </div>
        <div className={`text-sm ${trendColors[trend]}`}>{subtitle}</div>
      </CardContent>
    </Card>
  );
}

function formatMoney(cents) {
  return '₹' + (cents / 100).toFixed(2);
}

function getStatusVariant(status) {
  const variants = {
    PLANNING: 'secondary',
    ACTIVE: 'success',
    ON_HOLD: 'warning',
    COMPLETED: 'primary',
    CANCELLED: 'danger',
  };
  return variants[status] || 'secondary';
}
