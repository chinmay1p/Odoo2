import React from 'react';

export default function Badge({
  children,
  variant = 'default',
  size = 'md',
  className = ''
}) {
  const variants = {
    default: 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-200',
    primary: 'bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200',
    success: 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200',
    warning: 'bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-200',
    danger: 'bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200',
    info: 'bg-cyan-100 dark:bg-cyan-900 text-cyan-800 dark:text-cyan-200',
  };

  const sizes = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-2.5 py-1 text-sm',
    lg: 'px-3 py-1.5 text-base',
  };

  return (
    <span
      className={`
        inline-flex items-center font-medium rounded-full
        ${variants[variant]}
        ${sizes[size]}
        ${className}
      `}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }) {
  const statusMap = {
    // Project Status
    PLANNING: { variant: 'info', label: 'Planning' },
    ACTIVE: { variant: 'success', label: 'Active' },
    ON_HOLD: { variant: 'warning', label: 'On Hold' },
    COMPLETED: { variant: 'default', label: 'Completed' },
    CANCELLED: { variant: 'danger', label: 'Cancelled' },

    // Task State
    NEW: { variant: 'info', label: 'New' },
    IN_PROGRESS: { variant: 'primary', label: 'In Progress' },
    BLOCKED: { variant: 'danger', label: 'Blocked' },
    DONE: { variant: 'success', label: 'Done' },

    // Priority
    LOW: { variant: 'default', label: 'Low' },
    MEDIUM: { variant: 'info', label: 'Medium' },
    HIGH: { variant: 'warning', label: 'High' },
    URGENT: { variant: 'danger', label: 'Urgent' },

    // Timesheet/Expense Status
    DRAFT: { variant: 'default', label: 'Draft' },
    SUBMITTED: { variant: 'info', label: 'Submitted' },
    APPROVED: { variant: 'success', label: 'Approved' },
    REJECTED: { variant: 'danger', label: 'Rejected' },
    REIMBURSED: { variant: 'success', label: 'Reimbursed' },
    OVERRIDDEN: { variant: 'warning', label: 'Overridden' },

    // Document Status
    POSTED: { variant: 'primary', label: 'Posted' },
    PAID: { variant: 'success', label: 'Paid' },
  };

  const config = statusMap[status] || { variant: 'default', label: status };

  return <Badge variant={config.variant}>{config.label}</Badge>;
}
