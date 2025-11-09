import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useWebsocket } from '../../hooks/useWebsocket.js';
import { useToast } from '../../components/Toast.jsx';
import Card, { CardHeader, CardTitle, CardContent } from '../../components/Card.jsx';
import Button from '../../components/Button.jsx';
import Input, { Select, Textarea } from '../../components/Input.jsx';
import Modal from '../../components/Modal.jsx';
import Badge, { StatusBadge } from '../../components/Badge.jsx';
import LoadingSpinner from '../../components/LoadingSpinner.jsx';
import ProgressBar from '../../components/ProgressBar.jsx';

const TASK_STATES = ['NEW', 'IN_PROGRESS', 'BLOCKED', 'DONE'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export default function TaskBoard() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToast } = useToast();
  const [tasks, setTasks] = useState([]);
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  // Filter states
  const [localSearch, setLocalSearch] = useState('');
  const [filters, setFilters] = useState({
    search: '',
    state: 'ALL',
    priority: 'ALL',
    assigneeId: 'ALL',
    createdById: 'ALL',
    dueDateFrom: '',
    dueDateTo: ''
  });
  const [showFilters, setShowFilters] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    assigneeId: '',
    priority: 'MEDIUM',
    state: 'NEW',
    dueDate: ''
  });
  const [users, setUsers] = useState([]);
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');

  // Load project and users when projectId changes
  useEffect(() => {
    loadData();
  }, [projectId]);

  // Debounce search input to avoid reload on every keystroke
  useEffect(() => {
    const t = setTimeout(() => {
      setFilters((prev) => ({ ...prev, search: localSearch }));
    }, 500);
    return () => clearTimeout(t);
  }, [localSearch]);

  // Reload tasks when filters change
  useEffect(() => {
    // Don't reload if project not loaded yet
    if (!project) return;
    loadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  useWebsocket([{ projectId }], (msg) => {
    if (msg.type === 'task_update') {
      loadTasks();
    }
  });

  async function loadData() {
    try {
      setLoading(true);
      // Load project details and users; tasks are loaded via loadTasks (respecting filters)
      const [projectRes, usersRes] = await Promise.all([
        api.get(`/projects/${projectId}`).catch(() => ({ data: { project: null } })),
        api.get('/users').catch(() => ({ data: { users: [] } }))
      ]);

      setProject(projectRes.data.project);
      setUsers(usersRes.data.users || []);
      // Load tasks using current filters
      await loadTasks();
    } catch (error) {
      addToast('Failed to load tasks', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function loadTasks() {
    try {
      const params = {};
      if (filters.search) params.search = filters.search;
      if (filters.state && filters.state !== 'ALL') params.state = filters.state;
      if (filters.priority && filters.priority !== 'ALL') params.priority = filters.priority;
      if (filters.assigneeId && filters.assigneeId !== 'ALL') params.assigneeId = filters.assigneeId;
      if (filters.createdById && filters.createdById !== 'ALL') params.createdById = filters.createdById;
      if (filters.dueDateFrom) params.dueDateFrom = filters.dueDateFrom;
      if (filters.dueDateTo) params.dueDateTo = filters.dueDateTo;

      const res = await api.get(`/tasks/project/${projectId}`, { params });
      setTasks(res.data.tasks || []);
    } catch (error) {
      console.error('Failed to reload tasks:', error);
    }
  }

  async function handleCreateTask(e) {
    e.preventDefault();
    try {
      await api.post('/tasks', { ...form, projectId });
      addToast('Task created successfully!', 'success');
      setModalOpen(false);
      resetForm();
      loadTasks();
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to create task', 'error');
    }
  }

  async function handleUpdateTask(taskId, updates) {
    try {
      await api.patch(`/tasks/${taskId}`, updates);
      addToast('Task updated!', 'success');
      loadTasks();
    } catch (error) {
      addToast('Failed to update task', 'error');
    }
  }

  function resetForm() {
    setForm({
      title: '',
      description: '',
      assigneeId: '',
      priority: 'MEDIUM',
      state: 'NEW',
      dueDate: ''
    });
  }

  function handleClearFilters() {
    setLocalSearch('');
    setFilters({
      search: '',
      state: 'ALL',
      priority: 'ALL',
      assigneeId: 'ALL',
      createdById: 'ALL',
      dueDateFrom: '',
      dueDateTo: ''
    });
  }

  async function handleAddMember(e) {
    e.preventDefault();
    try {
      await api.post(`/projects/${projectId}/members`, { userId: selectedUserId });
      addToast('Member added successfully!', 'success');
      setShowMembersModal(false);
      setSelectedUserId('');
      loadData(); // Reload to get updated members
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to add member', 'error');
    }
  }

  async function handleRemoveMember(userId) {
    if (!confirm('Are you sure you want to remove this member?')) return;
    try {
      await api.delete(`/projects/${projectId}/members/${userId}`);
      addToast('Member removed', 'success');
      loadData();
    } catch (error) {
      addToast('Failed to remove member', 'error');
    }
  }

  function openTaskDetail(task) {
    setSelectedTask(task);
  }

  const canManage = ['ADMIN', 'MANAGER'].includes(user?.role);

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
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/dashboard/projects')}
            className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
              {project?.title || 'Task Board'}
            </h1>
            <p className="text-gray-600 dark:text-gray-400 mt-1">
              {project?.description || 'Manage tasks and track progress'}
            </p>
          </div>
        </div>
        {canManage && (
          <Button onClick={() => setModalOpen(true)}>
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            New Task
          </Button>
        )}
      </div>

      {/* Progress Bar */}
      {project && project.taskStats && (
        <Card>
          <CardContent className="p-6">
            <ProgressBar
              taskStats={project.taskStats}
              showLabel={true}
              showStats={true}
              size="md"
            />
          </CardContent>
        </Card>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {TASK_STATES.map((state) => {
          const count = tasks.filter(t => t.state === state).length;
          return (
            <Card key={state} padding={false} className="p-6">
              <div className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">
                {state.replace('_', ' ')}
              </div>
              <div className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                {count}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Project Members */}
      {canManage && project && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Project Members</CardTitle>
              <Button size="sm" onClick={() => setShowMembersModal(true)}>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
                Add Member
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {project.members && project.members.length > 0 ? (
                project.members.map((member) => (
                  <div key={member.userId} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white font-medium">
                        {member.user.name[0].toUpperCase()}
                      </div>
                      <div>
                        <div className="font-medium text-gray-900 dark:text-gray-100">
                          {member.user.name}
                        </div>
                        <div className="text-sm text-gray-500 dark:text-gray-400">
                          {member.user.role}
                          {member.teamHead && <Badge className="ml-2">Team Head</Badge>}
                        </div>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleRemoveMember(member.userId)}
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </Button>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                  No members assigned yet. Add members to get started!
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Search & Filters */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col lg:flex-row gap-6 items-start lg:items-center">
            {/* Search Bar */}
            <div className="flex-1 w-full lg:w-auto">
              <Input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Search tasks..."
                leftIcon={
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                }
              />
            </div>

            {/* Filter Button */}
            <Button
              onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
              variant={Object.values(filters).some(v => v && v !== '' && v !== 'ALL') || localSearch ? "primary" : "secondary"}
              className="w-full lg:w-auto"
            >
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
              </svg>
              Filters
              {(Object.values(filters).filter(v => v && v !== '' && v !== 'ALL').length > 0 || localSearch) && (
                <span className="ml-2 px-2 py-1 bg-white dark:bg-gray-900 text-indigo-600 dark:text-indigo-400 text-xs font-semibold rounded-full min-w-[20px]">
                  {Object.values(filters).filter(v => v && v !== '' && v !== 'ALL').length + (localSearch ? 1 : 0)}
                </span>
              )}
            </Button>
          </div>

          {/* Advanced Filters */}
          {showAdvancedFilters && (
            <div className="mt-6 pt-6 border-t border-gray-200 dark:border-gray-700 space-y-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Advanced Filters</h3>
                <button
                  onClick={handleClearFilters}
                  className="text-sm text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  Clear All
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    State
                  </label>
                  <select
                    value={filters.state}
                    onChange={(e) => setFilters(prev => ({ ...prev, state: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-transparent transition-all"
                  >
                    <option value="">All States</option>
                    {TASK_STATES.map(state => (
                      <option key={state} value={state}>{state.replace('_', ' ')}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Priority
                  </label>
                  <select
                    value={filters.priority}
                    onChange={(e) => setFilters(prev => ({ ...prev, priority: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-transparent transition-all"
                  >
                    <option value="">All Priorities</option>
                    {PRIORITIES.map(priority => (
                      <option key={priority} value={priority}>{priority}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Assignee
                  </label>
                  <select
                    value={filters.assigneeId}
                    onChange={(e) => setFilters(prev => ({ ...prev, assigneeId: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-transparent transition-all"
                  >
                    <option value="">All Assignees</option>
                    <option value="UNASSIGNED">Unassigned</option>
                    {users.map(user => (
                      <option key={user.id} value={user.id}>{user.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Created By
                  </label>
                  <select
                    value={filters.createdById}
                    onChange={(e) => setFilters(prev => ({ ...prev, createdById: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500 dark:focus:ring-indigo-400 focus:border-transparent transition-all"
                  >
                    <option value="">All Creators</option>
                    {users.map(user => (
                      <option key={user.id} value={user.id}>{user.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Due Date From
                  </label>
                  <Input
                    type="date"
                    value={filters.dueDateFrom}
                    onChange={(e) => setFilters(prev => ({ ...prev, dueDateFrom: e.target.value }))}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Due Date To
                  </label>
                  <Input
                    type="date"
                    value={filters.dueDateTo}
                    onChange={(e) => setFilters(prev => ({ ...prev, dueDateTo: e.target.value }))}
                  />
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Kanban Board */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {TASK_STATES.map((state) => (
          <div key={state} className="flex flex-col">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-semibold text-lg text-gray-900 dark:text-gray-100">
                {state.replace('_', ' ')}
              </h2>
              <span className="text-sm text-gray-500 dark:text-gray-400 font-medium">
                {tasks.filter(t => t.state === state).length}
              </span>
            </div>

            <div className="space-y-4 flex-1">
              {tasks
                .filter(t => t.state === state)
                .map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    onUpdate={handleUpdateTask}
                    onClick={() => openTaskDetail(task)}
                    canManage={canManage}
                  />
                ))}

              {tasks.filter(t => t.state === state).length === 0 && (
                <div className="text-center p-8 border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-lg text-gray-400 dark:text-gray-600">
                  No tasks
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Create Task Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          resetForm();
        }}
        title="Create New Task"
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateTask}>Create Task</Button>
          </>
        }
      >
        <form onSubmit={handleCreateTask} className="space-y-4">
          <Input
            label="Task Title"
            placeholder="Enter task name"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />

          <Textarea
            label="Description"
            placeholder="Enter task description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={3}
          />

          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Priority"
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
            >
              {PRIORITIES.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </Select>

            <Select
              label="Status"
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
            >
              {TASK_STATES.map(s => (
                <option key={s} value={s}>{s.replace('_', ' ')}</option>
              ))}
            </Select>
          </div>

          <Select
            label="Assign To"
            value={form.assigneeId}
            onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}
          >
            <option value="">Unassigned</option>
            {users.map(u => (
              <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
            ))}
          </Select>

          <Input
            label="Due Date"
            type="date"
            value={form.dueDate}
            onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
          />
        </form>
      </Modal>

      {/* Task Detail Modal */}
      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onUpdate={handleUpdateTask}
          users={users}
          canManage={canManage}
        />
      )}

      {/* Add Member Modal */}
      <Modal
        isOpen={showMembersModal}
        onClose={() => {
          setShowMembersModal(false);
          setSelectedUserId('');
        }}
        title="Add Project Member"
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowMembersModal(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddMember} disabled={!selectedUserId}>
              Add Member
            </Button>
          </>
        }
      >
        <form onSubmit={handleAddMember} className="space-y-4">
          <Select
            label="Select User"
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            required
          >
            <option value="">Choose a user...</option>
            {users
              .filter(u => !project?.members?.some(m => m.userId === u.id))
              .map(u => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.email}) - {u.role}
                </option>
              ))}
          </Select>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Select a user to add as a member of this project. Members will be able to view and work on project tasks.
          </p>
        </form>
      </Modal>
    </div>
  );
}

function TaskCard({ task, onUpdate, onClick, canManage }) {
  const [showStateMenu, setShowStateMenu] = useState(false);

  return (
    <Card
      padding={false}
      className="p-4 cursor-pointer hover:shadow-md transition-shadow"
      onClick={onClick}
    >
      <div className="space-y-3">
        {/* Title */}
        <h3 className="font-medium text-gray-900 dark:text-gray-100 line-clamp-2">
          {task.title}
        </h3>

        {/* Priority & Due Date */}
        <div className="flex items-center gap-2">
          <StatusBadge status={task.priority} />
          {task.dueDate && (
            <span className="text-xs text-gray-500 dark:text-gray-400">
              Due {new Date(task.dueDate).toLocaleDateString()}
            </span>
          )}
        </div>

        {/* Assignee */}
        {task.assignee && (
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-xs font-medium">
              {task.assignee.name[0].toUpperCase()}
            </div>
            <span className="text-sm text-gray-600 dark:text-gray-400">
              {task.assignee.name}
            </span>
          </div>
        )}

        {/* Move Task Button - Available for all users */}
        <div className="pt-2 border-t border-gray-200 dark:border-gray-700" onClick={(e) => e.stopPropagation()}>
          <div className="relative">
            <button
              onClick={(e) => {
                e.stopPropagation();
                setShowStateMenu(!showStateMenu);
              }}
              className="w-full text-xs px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors font-medium text-gray-700 dark:text-gray-300 flex items-center justify-between"
            >
              <span>Move Task</span>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {showStateMenu && (
              <div className="absolute z-10 mt-1 w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg shadow-lg overflow-hidden">
                {TASK_STATES.filter(s => s !== task.state).map(state => (
                  <button
                    key={state}
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdate(task.id, { state });
                      setShowStateMenu(false);
                    }}
                    className="w-full text-left text-xs px-3 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors text-gray-700 dark:text-gray-300"
                  >
                    <div className="flex items-center gap-2">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                      </svg>
                      {state.replace('_', ' ')}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

function TaskDetailModal({ task, onClose, onUpdate, users, canManage }) {
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    title: task.title,
    description: task.description || '',
    priority: task.priority,
    state: task.state,
    assigneeId: task.assignee?.id || '',
    dueDate: task.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] : ''
  });

  async function handleSave() {
    await onUpdate(task.id, form);
    setEditing(false);
    onClose();
  }

  // Allow members to update state even in view mode
  async function handleQuickStateChange(newState) {
    await onUpdate(task.id, { state: newState });
    onClose();
  }

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title={editing ? 'Edit Task' : 'Task Details'}
      size="lg"
      footer={
        editing ? (
          <>
            <Button variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave}>Save Changes</Button>
          </>
        ) : canManage ? (
          <Button onClick={() => setEditing(true)}>Edit Task</Button>
        ) : null
      }
    >
      {editing ? (
        <div className="space-y-4">
          <Input
            label="Task Title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <Textarea
            label="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            rows={4}
          />
          <div className="grid grid-cols-2 gap-4">
            <Select
              label="Priority"
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: e.target.value })}
            >
              {PRIORITIES.map(p => (
                <option key={p} value={p}>{p}</option>
              ))}
            </Select>
            <Select
              label="Status"
              value={form.state}
              onChange={(e) => setForm({ ...form, state: e.target.value })}
            >
              {TASK_STATES.map(s => (
                <option key={s} value={s}>{s.replace('_', ' ')}</option>
              ))}
            </Select>
          </div>
          <Select
            label="Assign To"
            value={form.assigneeId}
            onChange={(e) => setForm({ ...form, assigneeId: e.target.value })}
          >
            <option value="">Unassigned</option>
            {users.map(u => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </Select>
          <Input
            label="Due Date"
            type="date"
            value={form.dueDate}
            onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
          />
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <h3 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">
              {task.title}
            </h3>
            {task.description && (
              <p className="text-gray-600 dark:text-gray-400 whitespace-pre-wrap">
                {task.description}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 py-4 border-y border-gray-200 dark:border-gray-700">
            <div>
              <div className="text-sm text-gray-500 dark:text-gray-400 mb-1">Status</div>
              <StatusBadge status={task.state} />
            </div>
            <div>
              <div className="text-sm text-gray-500 dark:text-gray-400 mb-1">Priority</div>
              <StatusBadge status={task.priority} />
            </div>
            <div>
              <div className="text-sm text-gray-500 dark:text-gray-400 mb-1">Assignee</div>
              <div className="font-medium text-gray-900 dark:text-gray-100">
                {task.assignee?.name || 'Unassigned'}
              </div>
            </div>
            <div>
              <div className="text-sm text-gray-500 dark:text-gray-400 mb-1">Due Date</div>
              <div className="font-medium text-gray-900 dark:text-gray-100">
                {task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'Not set'}
              </div>
            </div>
          </div>

          {/* Quick State Change for all users */}
          {!canManage && (
            <div>
              <div className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Move Task To:
              </div>
              <div className="flex flex-wrap gap-2">
                {TASK_STATES.filter(s => s !== task.state).map(state => (
                  <Button
                    key={state}
                    size="sm"
                    variant="outline"
                    onClick={() => handleQuickStateChange(state)}
                  >
                    {state.replace('_', ' ')}
                  </Button>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="text-sm text-gray-500 dark:text-gray-400 mb-1">Created</div>
            <div className="text-sm text-gray-900 dark:text-gray-100">
              {new Date(task.createdAt).toLocaleString()} by {task.createdBy?.name}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
