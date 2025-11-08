import React from 'react';

/**
 * ProgressBar component for displaying task completion progress
 * @param {Object} taskStats - Task statistics object
 * @param {number} taskStats.total - Total number of tasks
 * @param {number} taskStats.completed - Number of completed tasks
 * @param {number} taskStats.progressPercentage - Calculated percentage (0-100)
 * @param {boolean} showLabel - Whether to show the label (default: true)
 * @param {boolean} showStats - Whether to show detailed stats (default: false)
 * @param {string} size - Size variant: 'sm', 'md', 'lg' (default: 'md')
 */
export default function ProgressBar({
  taskStats,
  showLabel = true,
  showStats = false,
  size = 'md'
}) {
  const { total = 0, completed = 0, progressPercentage = 0 } = taskStats || {};

  // Size variants
  const heightClasses = {
    sm: 'h-1.5',
    md: 'h-2.5',
    lg: 'h-4'
  };

  const textSizeClasses = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-base'
  };

  // Color based on progress
  const getProgressColor = () => {
    if (progressPercentage === 0) return 'bg-gray-400 dark:bg-gray-600';
    if (progressPercentage === 100) return 'bg-green-500 dark:bg-green-600';
    if (progressPercentage >= 75) return 'bg-blue-500 dark:bg-blue-600';
    if (progressPercentage >= 50) return 'bg-yellow-500 dark:bg-yellow-600';
    if (progressPercentage >= 25) return 'bg-orange-500 dark:bg-orange-600';
    return 'bg-red-500 dark:bg-red-600';
  };

  // Message when no tasks exist
  if (total === 0) {
    return (
      <div className="space-y-1">
        {showLabel && (
          <div className={`flex items-center justify-between ${textSizeClasses[size]} text-gray-500 dark:text-gray-400`}>
            <span>No tasks created</span>
          </div>
        )}
        <div className={`w-full ${heightClasses[size]} bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden`}>
          <div className="h-full w-0 bg-gray-400 dark:bg-gray-600 transition-all duration-300" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {showLabel && (
        <div className={`flex items-center justify-between ${textSizeClasses[size]} text-gray-700 dark:text-gray-300`}>
          <span className="font-medium">Progress</span>
          <span className="font-semibold">{progressPercentage}%</span>
        </div>
      )}

      {showStats && (
        <div className={`flex items-center justify-between ${textSizeClasses[size]} text-gray-600 dark:text-gray-400`}>
          <span>{completed} of {total} tasks completed</span>
        </div>
      )}

      <div className={`w-full ${heightClasses[size]} bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden`}>
        <div
          className={`h-full ${getProgressColor()} transition-all duration-500 ease-out rounded-full`}
          style={{ width: `${progressPercentage}%` }}
        />
      </div>

      {showStats && total > 0 && (
        <div className={`flex gap-3 ${textSizeClasses[size]} text-gray-600 dark:text-gray-400 pt-1`}>
          {taskStats.new > 0 && (
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-gray-400"></span>
              {taskStats.new} New
            </span>
          )}
          {taskStats.inProgress > 0 && (
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-blue-500"></span>
              {taskStats.inProgress} In Progress
            </span>
          )}
          {taskStats.blocked > 0 && (
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-red-500"></span>
              {taskStats.blocked} Blocked
            </span>
          )}
          {taskStats.completed > 0 && (
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-green-500"></span>
              {taskStats.completed} Done
            </span>
          )}
        </div>
      )}
    </div>
  );
}
