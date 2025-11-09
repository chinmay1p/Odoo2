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

  if (!columns || columns.length === 0) {
    return '';
  }

  try {
    // Extract headers
    const headers = columns.map(col => col.header || 'Unknown');

    // Build CSV rows
    const rows = data.map(row => {
      return columns.map(col => {
        let value = '';

        if (col.accessor) {
          // Handle nested properties (e.g., 'user.name')
          const keys = col.accessor.split('.');
          value = keys.reduce((obj, key) => {
            return obj && typeof obj === 'object' ? obj[key] : undefined;
          }, row);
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
  } catch (error) {
    console.error('JSON to CSV conversion error:', error);
    throw new Error('Failed to convert data to CSV format');
  }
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
  if (!data || data.length === 0) {
    throw new Error('No data to export');
  }

  if (!columns || columns.length === 0) {
    throw new Error('No columns defined for export');
  }

  try {
    const csv = jsonToCSV(data, columns);

    if (!csv) {
      throw new Error('Failed to generate CSV content');
    }

    downloadCSV(csv, filename);
  } catch (error) {
    console.error('Export error:', error);
    throw new Error(`Failed to export data: ${error.message}`);
  }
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
  if (!projects || projects.length === 0) {
    throw new Error('No projects data provided for export');
  }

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
    budgetCents: p.budgetCents ? `₹${(p.budgetCents / 100).toFixed(2)}` : '₹0.00',
    startDate: p.startDate ? new Date(p.startDate).toLocaleDateString() : '',
    endDate: p.endDate ? new Date(p.endDate).toLocaleDateString() : '',
    client: p.client || '',
    description: p.description || '',
    'manager.name': p.manager?.name || '',
    '_count.tasks': p._count?.tasks || 0,
    '_count.members': p._count?.members || 0,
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

/**
 * Export project-wise combined invoice summary to CSV
 */
export function exportProjectWiseInvoicesToCSV(projectData, filename = 'project-wise-invoices-export.csv') {
  const columns = [
    { header: 'Project Title', accessor: 'projectTitle' },
    { header: 'Project Client', accessor: 'projectClient' },
    { header: 'Project Status', accessor: 'projectStatus' },
    { header: 'Total Invoices', accessor: 'invoiceCount' },
    { header: 'Total Amount', accessor: 'totalAmount' },
    { header: 'Paid Amount', accessor: 'paidAmount' },
    { header: 'Pending Amount', accessor: 'pendingAmount' },
    { header: 'Invoice Numbers', accessor: 'invoiceNumbers' },
    { header: 'Latest Invoice Date', accessor: 'latestInvoiceDate' },
    { header: 'First Invoice Date', accessor: 'firstInvoiceDate' },
  ];

  exportToCSV(projectData, columns, filename);
}

/**
 * Export detailed project-wise invoice breakdown to CSV
 */
export function exportDetailedProjectInvoicesToCSV(projectData, filename = 'detailed-project-invoices-export.csv') {
  const rows = [];

  projectData.forEach(project => {
    if (project.invoices && project.invoices.length > 0) {
      project.invoices.forEach(invoice => {
        rows.push({
          projectTitle: project.projectTitle,
          projectClient: project.projectClient,
          projectStatus: project.projectStatus,
          projectManager: project.projectManager,
          projectBudget: project.projectBudget,
          invoiceNumber: invoice.number,
          invoiceStatus: invoice.status,
          invoiceAmount: `₹${(invoice.totalCents / 100).toFixed(2)}`,
          invoiceDate: new Date(invoice.createdAt).toLocaleDateString(),
          invoiceDueDate: invoice.dueDate ? new Date(invoice.dueDate).toLocaleDateString() : '',
          daysSinceCreation: Math.floor((new Date() - new Date(invoice.createdAt)) / (1000 * 60 * 60 * 24)),
        });
      });
    } else {
      // Include projects without invoices
      rows.push({
        projectTitle: project.projectTitle,
        projectClient: project.projectClient,
        projectStatus: project.projectStatus,
        projectManager: project.projectManager,
        projectBudget: project.projectBudget,
        invoiceNumber: 'No Invoices',
        invoiceStatus: 'N/A',
        invoiceAmount: '₹0.00',
        invoiceDate: 'N/A',
        invoiceDueDate: 'N/A',
        daysSinceCreation: 0,
      });
    }
  });

  const columns = [
    { header: 'Project Title', accessor: 'projectTitle' },
    { header: 'Project Client', accessor: 'projectClient' },
    { header: 'Project Status', accessor: 'projectStatus' },
    { header: 'Project Manager', accessor: 'projectManager' },
    { header: 'Project Budget', accessor: 'projectBudget' },
    { header: 'Invoice Number', accessor: 'invoiceNumber' },
    { header: 'Invoice Status', accessor: 'invoiceStatus' },
    { header: 'Invoice Amount', accessor: 'invoiceAmount' },
    { header: 'Invoice Date', accessor: 'invoiceDate' },
    { header: 'Invoice Due Date', accessor: 'invoiceDueDate' },
    { header: 'Days Since Creation', accessor: 'daysSinceCreation' },
  ];

  exportToCSV(rows, columns, filename);
}

/**
 * Generate project-wise invoice summary data
 */
export function generateProjectWiseInvoiceData(projects, invoices) {
  return projects.map(project => {
    const projectInvoices = invoices.filter(inv => inv.projectId === project.id);

    const totalAmount = projectInvoices.reduce((sum, inv) => sum + (inv.totalCents || 0), 0);
    const paidAmount = projectInvoices
      .filter(inv => inv.status === 'PAID')
      .reduce((sum, inv) => sum + (inv.totalCents || 0), 0);
    const pendingAmount = totalAmount - paidAmount;

    const invoiceDates = projectInvoices
      .map(inv => new Date(inv.createdAt))
      .filter(date => !isNaN(date));

    return {
      projectId: project.id,
      projectTitle: project.title,
      projectClient: project.client || 'No Client',
      projectStatus: project.status,
      projectManager: project.manager?.name || 'No Manager',
      projectBudget: `₹${(project.budgetCents / 100).toFixed(2)}`,
      invoiceCount: projectInvoices.length,
      totalAmount: `₹${(totalAmount / 100).toFixed(2)}`,
      paidAmount: `₹${(paidAmount / 100).toFixed(2)}`,
      pendingAmount: `₹${(pendingAmount / 100).toFixed(2)}`,
      invoiceNumbers: projectInvoices.map(inv => inv.number).join(', ') || 'No Invoices',
      latestInvoiceDate: invoiceDates.length > 0
        ? new Date(Math.max(...invoiceDates)).toLocaleDateString()
        : 'No Invoices',
      firstInvoiceDate: invoiceDates.length > 0
        ? new Date(Math.min(...invoiceDates)).toLocaleDateString()
        : 'No Invoices',
      invoices: projectInvoices, // Keep for detailed export
    };
  });
}

/**
 * Download combined invoices for a specific project as PDF
 */
export async function downloadCombinedProjectInvoices(projectId, projectTitle) {
  try {
    const token = localStorage.getItem('token');
    const response = await fetch(`/api/financials/projects/${projectId}/combined-invoice`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      // Try to get the error message from the response
      let errorMessage = 'Failed to generate combined invoice PDF';
      try {
        const errorData = await response.json();
        if (errorData.error) {
          errorMessage = errorData.error;
        }
      } catch (parseError) {
        // If we can't parse JSON, use the default message
      }

      throw new Error(errorMessage);
    }

    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${projectTitle.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_combined_invoices.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  } catch (error) {
    throw error;
  }
}

/**
 * Export combined project invoices data for multiple projects
 */
export function exportCombinedProjectInvoicesCSV(projectsData, filename = 'combined-project-invoices-export.csv') {
  const rows = [];

  projectsData.forEach(project => {
    if (project.invoices && project.invoices.length > 0) {
      const totalAmount = project.invoices.reduce((sum, inv) => sum + (inv.totalCents || 0), 0);
      const paidInvoices = project.invoices.filter(inv => inv.status === 'PAID');
      const draftInvoices = project.invoices.filter(inv => inv.status === 'DRAFT');
      const postedInvoices = project.invoices.filter(inv => inv.status === 'POSTED');

      rows.push({
        projectTitle: project.projectTitle || project.title,
        projectClient: project.projectClient || project.client || 'No Client',
        projectManager: project.projectManager || project.manager?.name || 'No Manager',
        totalInvoices: project.invoices.length,
        combinedAmount: `₹${(totalAmount / 100).toFixed(2)}`,
        paidInvoices: paidInvoices.length,
        paidAmount: `₹${(paidInvoices.reduce((sum, inv) => sum + (inv.totalCents || 0), 0) / 100).toFixed(2)}`,
        draftInvoices: draftInvoices.length,
        draftAmount: `₹${(draftInvoices.reduce((sum, inv) => sum + (inv.totalCents || 0), 0) / 100).toFixed(2)}`,
        postedInvoices: postedInvoices.length,
        postedAmount: `₹${(postedInvoices.reduce((sum, inv) => sum + (inv.totalCents || 0), 0) / 100).toFixed(2)}`,
        invoiceNumbers: project.invoices.map(inv => inv.number).join(' | '),
        dateRange: project.invoices.length > 0 ?
          `${new Date(Math.min(...project.invoices.map(i => new Date(i.createdAt)))).toLocaleDateString()} - ${new Date(Math.max(...project.invoices.map(i => new Date(i.createdAt)))).toLocaleDateString()}` :
          'N/A',
        averageInvoiceAmount: `₹${(totalAmount / project.invoices.length / 100).toFixed(2)}`,
        pendingAmount: `₹${((totalAmount - paidInvoices.reduce((sum, inv) => sum + (inv.totalCents || 0), 0)) / 100).toFixed(2)}`,
      });
    }
  });

  const columns = [
    { header: 'Project Title', accessor: 'projectTitle' },
    { header: 'Client', accessor: 'projectClient' },
    { header: 'Manager', accessor: 'projectManager' },
    { header: 'Total Invoices', accessor: 'totalInvoices' },
    { header: 'Combined Amount', accessor: 'combinedAmount' },
    { header: 'Paid Invoices', accessor: 'paidInvoices' },
    { header: 'Paid Amount', accessor: 'paidAmount' },
    { header: 'Draft Invoices', accessor: 'draftInvoices' },
    { header: 'Draft Amount', accessor: 'draftAmount' },
    { header: 'Posted Invoices', accessor: 'postedInvoices' },
    { header: 'Posted Amount', accessor: 'postedAmount' },
    { header: 'Pending Amount', accessor: 'pendingAmount' },
    { header: 'Average Invoice Amount', accessor: 'averageInvoiceAmount' },
    { header: 'Invoice Numbers', accessor: 'invoiceNumbers' },
    { header: 'Date Range', accessor: 'dateRange' },
  ];

  exportToCSV(rows, columns, filename);
}
