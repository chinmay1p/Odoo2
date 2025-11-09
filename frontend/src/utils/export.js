/**
 * Export utility functions for CSV and Excel downloads
 */

/**
 * Convert JSON data to CSV format
 * @param {Array} data - Array of objects to convert
 * @param {Array} columns - Column definitions with header and accessor
 * @returns {string} CSV string
 */
export function jsonToCSV(data, columns) {
  if (!data || data.length === 0) {
    return '';
  }

  // Extract headers
  const headers = columns.map(col => col.header);

  // Build CSV rows
  const rows = data.map(row => {
    return columns.map(col => {
      let value = '';

      if (col.accessor) {
        // Handle nested properties (e.g., 'user.name')
        const keys = col.accessor.split('.');
        value = keys.reduce((obj, key) => obj?.[key], row);
      } else if (col.render) {
        // For custom render functions, try to extract text value
        value = getCellValue(row, col);
      }

      // Handle different value types
      if (value === null || value === undefined) {
        return '';
      }

      // Convert to string and escape quotes
      value = String(value).replace(/"/g, '""');

      // Wrap in quotes if contains comma, newline, or quote
      if (value.includes(',') || value.includes('\n') || value.includes('"')) {
        return `"${value}"`;
      }

      return value;
    });
  });

  // Combine headers and rows
  return [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
}

/**
 * Extract cell value from custom render functions
 */
function getCellValue(row, column) {
  if (column.accessor) {
    const keys = column.accessor.split('.');
    return keys.reduce((obj, key) => obj?.[key], row);
  }

  // Try to extract simple values from common patterns
  if (column.header === 'Date' || column.header.includes('Date')) {
    if (row.date) return new Date(row.date).toLocaleDateString();
    if (row.createdAt) return new Date(row.createdAt).toLocaleDateString();
  }

  if (column.header === 'Status') {
    return row.status || '';
  }

  if (column.header === 'Amount') {
    if (row.amountCents) return (row.amountCents / 100).toFixed(2);
    if (row.totalCents) return (row.totalCents / 100).toFixed(2);
  }

  if (column.header === 'Hours') {
    return row.hours || '';
  }

  if (column.header === 'Billable' || column.header === 'Type') {
    return row.billable ? 'Billable' : 'Non-billable';
  }

  if (column.header === 'User' || column.header === 'Submitted By' || column.header === 'Created By') {
    return row.user?.name || '';
  }

  if (column.header === 'Project') {
    return row.project?.title || '';
  }

  if (column.header === 'Task') {
    return row.task?.title || '';
  }

  if (column.header === 'Description') {
    return row.description || '';
  }

  if (column.header === 'Manager' || column.header === 'Approved By') {
    return row.manager?.name || row.approvedBy?.name || '';
  }

  if (column.header === 'Client') {
    return row.client || '';
  }

  if (column.header === 'Budget') {
    return row.budgetCents ? (row.budgetCents / 100).toFixed(2) : '';
  }

  return '';
}

/**
 * Download CSV file
 * @param {string} csv - CSV string content
 * @param {string} filename - Name of the file to download
 */
export function downloadCSV(csv, filename = 'export.csv') {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');

  if (navigator.msSaveBlob) {
    // IE 10+
    navigator.msSaveBlob(blob, filename);
  } else {
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}

/**
 * Export data to CSV
 * @param {Array} data - Data to export
 * @param {Array} columns - Column definitions
 * @param {string} filename - Filename for the export
 */
export function exportToCSV(data, columns, filename = 'export.csv') {
  const csv = jsonToCSV(data, columns);

  if (!csv) {
    throw new Error('No data to export');
  }

  downloadCSV(csv, filename);
}

/**
 * Export timesheets to CSV with proper formatting
 */
export function exportTimesheetsToCSV(timesheets, filename = 'timesheets-export.csv') {
  const columns = [
    { header: 'Date', accessor: 'date' },
    { header: 'User', accessor: 'user.name' },
    { header: 'Project', accessor: 'project.title' },
    { header: 'Task', accessor: 'task.title' },
    { header: 'Hours', accessor: 'hours' },
    { header: 'Billable', accessor: 'billable' },
    { header: 'Status', accessor: 'status' },
    { header: 'Notes', accessor: 'notes' },
    { header: 'Approved By', accessor: 'approvedBy.name' },
  ];

  const formattedData = timesheets.map(t => ({
    ...t,
    date: new Date(t.date).toLocaleDateString(),
    billable: t.billable ? 'Yes' : 'No',
  }));

  exportToCSV(formattedData, columns, filename);
}

/**
 * Export expenses to CSV with proper formatting
 */
export function exportExpensesToCSV(expenses, filename = 'expenses-export.csv') {
  const columns = [
    { header: 'Date', accessor: 'createdAt' },
    { header: 'Submitted By', accessor: 'user.name' },
    { header: 'Project', accessor: 'project.title' },
    { header: 'Task', accessor: 'task.title' },
    { header: 'Description', accessor: 'description' },
    { header: 'Amount', accessor: 'amountCents' },
    { header: 'Billable', accessor: 'billable' },
    { header: 'Status', accessor: 'status' },
    { header: 'Receipt', accessor: 'receiptPath' },
  ];

  const formattedData = expenses.map(e => ({
    ...e,
    createdAt: new Date(e.createdAt).toLocaleDateString(),
    amountCents: `₹${(e.amountCents / 100).toFixed(2)}`,
    billable: e.billable ? 'Yes' : 'No',
    receiptPath: e.receiptPath ? 'Yes' : 'No',
  }));

  exportToCSV(formattedData, columns, filename);
}

/**
 * Export projects to CSV with proper formatting
 */
export function exportProjectsToCSV(projects, filename = 'projects-export.csv') {
  const columns = [
    { header: 'Title', accessor: 'title' },
    { header: 'Client', accessor: 'client' },
    { header: 'Status', accessor: 'status' },
    { header: 'Manager', accessor: 'manager.name' },
    { header: 'Budget', accessor: 'budgetCents' },
    { header: 'Start Date', accessor: 'startDate' },
    { header: 'End Date', accessor: 'endDate' },
    { header: 'Tasks', accessor: '_count.tasks' },
    { header: 'Members', accessor: '_count.members' },
    { header: 'Description', accessor: 'description' },
  ];

  const formattedData = projects.map(p => ({
    ...p,
    budgetCents: `₹${(p.budgetCents / 100).toFixed(2)}`,
    startDate: p.startDate ? new Date(p.startDate).toLocaleDateString() : '',
    endDate: p.endDate ? new Date(p.endDate).toLocaleDateString() : '',
  }));

  exportToCSV(formattedData, columns, filename);
}

/**
 * Export invoices to CSV with proper formatting
 */
export function exportInvoicesToCSV(invoices, filename = 'invoices-export.csv') {
  const columns = [
    { header: 'Invoice #', accessor: 'number' },
    { header: 'Status', accessor: 'status' },
    { header: 'Amount', accessor: 'totalCents' },
    { header: 'Date', accessor: 'createdAt' },
    { header: 'Project', accessor: 'project.title' },
  ];

  const formattedData = invoices.map(i => ({
    ...i,
    totalCents: `₹${(i.totalCents / 100).toFixed(2)}`,
    createdAt: new Date(i.createdAt).toLocaleDateString(),
  }));

  exportToCSV(formattedData, columns, filename);
}
