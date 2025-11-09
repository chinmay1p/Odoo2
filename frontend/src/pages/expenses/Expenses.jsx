// import React, { useEffect, useState } from 'react';
// import { useNavigate } from 'react-router-dom';
// import api from '../../api';
// import { useAuth } from '../../contexts/AuthContext.jsx';
// import { useToast } from '../../components/Toast.jsx';
// import { exportExpensesToCSV } from '../../utils/export.js';
// import Card, { CardHeader, CardTitle, CardContent } from '../../components/Card.jsx';
// import Button from '../../components/Button.jsx';
// import Input, { Select, Textarea, Checkbox } from '../../components/Input.jsx';
// import Modal from '../../components/Modal.jsx';
// import Table from '../../components/Table.jsx';
// import { StatusBadge } from '../../components/Badge.jsx';
// import LoadingSpinner from '../../components/LoadingSpinner.jsx';

// export default function Expenses() {
//   const { user } = useAuth();
//   const { addToast } = useToast();
//   const navigate = useNavigate();
//   const [expenses, setExpenses] = useState([]);
//   const [projects, setProjects] = useState([]);
//   const [loading, setLoading] = useState(true);
//   const [modalOpen, setModalOpen] = useState(false);
//   const [form, setForm] = useState({
//     projectId: '',
//     description: '',
//     amountCents: '',
//     billable: false,
//     receipt: null
//   });
//   const [receiptPreview, setReceiptPreview] = useState(null);

//   // Filter states
//   const [filters, setFilters] = useState({
//     status: 'ALL',
//     billable: 'ALL',
//     projectId: 'ALL',
//     startDate: '',
//     endDate: ''
//   });

//   useEffect(() => {
//     loadData();
//   }, []);

//   async function loadData() {
//     try {
//       setLoading(true);
//       const [expensesRes, projectsRes] = await Promise.all([
//         api.get('/expenses'),
//         api.get('/projects')
//       ]);
//       setExpenses(expensesRes.data.expenses || []);
//       setProjects(projectsRes.data.projects || []);
//     } catch (error) {
//       addToast('Failed to load expenses', 'error');
//     } finally {
//       setLoading(false);
//     }
//   }

//   async function handleSubmit(e) {
//     e.preventDefault();
//     try {
//       const formData = new FormData();
//       formData.append('projectId', form.projectId);
//       formData.append('description', form.description);
//       formData.append('amountCents', parseInt(parseFloat(form.amountCents) * 100));
//       formData.append('billable', form.billable);
//       if (form.receipt) {
//         formData.append('receipt', form.receipt);
//       }

//       await api.post('/expenses', formData, {
//         headers: { 'Content-Type': 'multipart/form-data' }
//       });
//       addToast('Expense submitted!', 'success');
//       setModalOpen(false);
//       resetForm();
//       loadData();
//     } catch (error) {
//       addToast(error.response?.data?.error || 'Failed to submit expense', 'error');
//     }
//   }

//   function resetForm() {
//     setForm({
//       projectId: '',
//       description: '',
//       amountCents: '',
//       billable: false,
//       receipt: null
//     });
//     setReceiptPreview(null);
//   }

//   function handleFileChange(e) {
//     const file = e.target.files[0];
//     if (file) {
//       setForm({ ...form, receipt: file });

//       // Create preview for images
//       if (file.type.startsWith('image/')) {
//         const reader = new FileReader();
//         reader.onloadend = () => {
//           setReceiptPreview(reader.result);
//         };
//         reader.readAsDataURL(file);
//       } else {
//         setReceiptPreview(null);
//       }
//     }
//   }

//   const canApprove = ['ADMIN', 'MANAGER'].includes(user?.role);
//   const canMarkPaid = ['ADMIN', 'SALES'].includes(user?.role);
//   const canCreateExpense = ['MEMBER', 'MANAGER', 'ADMIN'].includes(user?.role); // Employees, managers, and admins can create expenses
//   const canGenerateInvoice = ['ADMIN', 'SALES', 'MANAGER'].includes(user?.role);

//   // Filter expenses based on filter criteria
//   const filteredExpenses = expenses.filter(expense => {
//     if (filters.status !== 'ALL' && expense.status !== filters.status) return false;
//     if (filters.billable !== 'ALL') {
//       const isBillable = filters.billable === 'TRUE';
//       if (expense.billable !== isBillable) return false;
//     }
//     if (filters.projectId !== 'ALL' && expense.projectId !== filters.projectId) return false;
//     if (filters.startDate) {
//       const expenseDate = new Date(expense.createdAt);
//       const startDate = new Date(filters.startDate);
//       if (expenseDate < startDate) return false;
//     }
//     if (filters.endDate) {
//       const expenseDate = new Date(expense.createdAt);
//       const endDate = new Date(filters.endDate);
//       endDate.setHours(23, 59, 59);
//       if (expenseDate > endDate) return false;
//     }
//     return true;
//   });

//   const totalAmount = filteredExpenses.reduce((sum, e) => sum + e.amountCents, 0);
//   const pendingAmount = filteredExpenses
//     .filter(e => e.status === 'SUBMITTED')
//     .reduce((sum, e) => sum + e.amountCents, 0);
//   const approvedAmount = filteredExpenses
//     .filter(e => e.status === 'APPROVED' || e.status === 'REIMBURSED')
//     .reduce((sum, e) => sum + e.amountCents, 0);
//   const billableAmount = filteredExpenses
//     .filter(e => e.status === 'APPROVED' && e.billable)
//     .reduce((sum, e) => sum + e.amountCents, 0);
//   const billableCount = filteredExpenses
//     .filter(e => e.status === 'APPROVED' && e.billable).length;

//   const columns = [
//     {
//       header: 'Date',
//       accessor: 'createdAt',
//       render: (row) => new Date(row.createdAt).toLocaleDateString('en-US', {
//         year: 'numeric',
//         month: 'short',
//         day: 'numeric'
//       }),
//     },
//     {
//       header: 'Submitted By',
//       render: (row) => (
//         <div className="text-sm">
//           <div className="font-medium text-gray-900 dark:text-gray-100">
//             {row.user?.name || 'Unknown'}
//           </div>
//           <div className="text-gray-500 dark:text-gray-400">
//             {row.user?.email || ''}
//           </div>
//         </div>
//       ),
//     },
//     {
//       header: 'Description',
//       render: (row) => (
//         <div>
//           <div className="font-medium text-gray-900 dark:text-gray-100">
//             {row.description || 'No description'}
//           </div>
//           {row.project && (
//             <div className="text-sm text-gray-500 dark:text-gray-400">
//               {row.project.title}
//             </div>
//           )}
//         </div>
//       ),
//     },
//     {
//       header: 'Amount',
//       accessor: 'amountCents',
//       render: (row) => (
//         <span className="font-semibold text-gray-900 dark:text-gray-100">
//           ₹{(row.amountCents / 100).toFixed(2)}
//         </span>
//       ),
//     },
//     {
//       header: 'Status',
//       accessor: 'status',
//       render: (row) => <StatusBadge status={row.status} />,
//     },
//     {
//       header: 'Receipt',
//       render: (row) => (
//         row.receiptPath ? (
//           <div className="flex gap-2">
//             <a
//               href={`${import.meta.env.VITE_API_URL || 'http://localhost:4000'}${row.receiptPath}`}
//               target="_blank"
//               rel="noopener noreferrer"
//               className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline text-sm"
//             >
//               <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
//                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
//                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
//               </svg>
//               View
//             </a>
//             <a
//               href={`${import.meta.env.VITE_API_URL || 'http://localhost:4000'}/api/expenses/${row.id}/receipt`}
//               download
//               className="inline-flex items-center gap-1 text-green-600 dark:text-green-400 hover:underline text-sm"
//             >
//               <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
//                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
//               </svg>
//               Download
//             </a>
//           </div>
//         ) : (
//           <span className="text-gray-400 text-sm">No receipt</span>
//         )
//       ),
//     },
//     {
//       header: 'Actions',
//       render: (row) => (
//         <div className="flex gap-2">
//           {canApprove && row.status === 'SUBMITTED' && (
//             <>
//               <Button
//                 size="sm"
//                 variant="success"
//                 onClick={() => handleApprove(row.id, 'APPROVED')}
//               >
//                 Approve
//               </Button>
//               <Button
//                 size="sm"
//                 variant="danger"
//                 onClick={() => handleApprove(row.id, 'REJECTED')}
//               >
//                 Reject
//               </Button>
//             </>
//           )}
//           {canMarkPaid && row.status === 'APPROVED' && (
//             <Button
//               size="sm"
//               variant="primary"
//               onClick={() => handleApprove(row.id, 'REIMBURSED')}
//             >
//               Mark Paid
//             </Button>
//           )}
//         </div>
//       ),
//     },
//   ];

//   async function handleApprove(id, status) {
//     try {
//       await api.patch(`/expenses/${id}/approve`, { status });
//       addToast(`Expense ${status.toLowerCase()}!`, 'success');
//       loadData();
//     } catch (error) {
//       addToast('Failed to update expense', 'error');
//     }
//   }

//   async function handleSubmitForApproval(id) {
//     try {
//       await api.patch(`/expenses/${id}`, { status: 'SUBMITTED' });
//       addToast('Expense submitted for approval!', 'success');
//       loadData();
//     } catch (error) {
//       addToast('Failed to submit expense', 'error');
//     }
//   }

//   function handleGoToFinancials() {
//     navigate('/financials');
//   }

//   function handleExport() {
//     try {
//       const filename = `expenses-${new Date().toISOString().split('T')[0]}.csv`;
//       exportExpensesToCSV(filteredExpenses, filename);
//       addToast('Expenses exported successfully!', 'success');
//     } catch (error) {
//       addToast('Failed to export expenses', 'error');
//     }
//   }

//   if (loading) {
//     return (
//       <div className="flex items-center justify-center min-h-[400px]">
//         <LoadingSpinner size="lg" />
//       </div>
//     );
//   }

//   return (
//     <div className="space-y-6 animate-fadeIn max-w-[1600px] mx-auto">
//       {/* Header */}
//       <div className="flex items-center justify-between">
//         <div>
//           <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
//             Expenses
//           </h1>
//           <p className="text-gray-600 dark:text-gray-400 mt-1">
//             {canCreateExpense
//               ? 'Submit expenses for approval and reimbursement'
//               : 'Review and approve expense claims from team members'
//             }
//           </p>
//         </div>
//         <div className="flex gap-2">
//           {canGenerateInvoice && billableCount > 0 && (
//             <Button onClick={handleGoToFinancials} variant="outline">
//               <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
//                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
//               </svg>
//               Go to Financials
//             </Button>
//           )}
//           {canCreateExpense && (
//             <Button onClick={() => setModalOpen(true)}>
//               <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
//                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
//               </svg>
//               New Expense
//             </Button>
//           )}
//         </div>
//       </div>

//       {/* Stats */}
//       <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
//         <Card padding={false} className="p-6">
//           <div className="flex items-center justify-between">
//             <div>
//               <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
//                 Total Expenses
//               </div>
//               <div className="text-3xl font-bold text-gray-900 dark:text-gray-100">
//                 ₹{(totalAmount / 100).toFixed(2)}
//               </div>
//             </div>
//             <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
//               <svg className="w-6 h-6 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
//                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
//               </svg>
//             </div>
//           </div>
//         </Card>

//         <Card padding={false} className="p-6">
//           <div className="flex items-center justify-between">
//             <div>
//               <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
//                 Pending Approval
//               </div>
//               <div className="text-3xl font-bold text-gray-900 dark:text-gray-100">
//                 ₹{(pendingAmount / 100).toFixed(2)}
//               </div>
//             </div>
//             <div className="w-12 h-12 bg-yellow-100 dark:bg-yellow-900/30 rounded-lg flex items-center justify-center">
//               <svg className="w-6 h-6 text-yellow-600 dark:text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
//                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
//               </svg>
//             </div>
//           </div>
//         </Card>

//         <Card padding={false} className="p-6">
//           <div className="flex items-center justify-between">
//             <div>
//               <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
//                 Approved
//               </div>
//               <div className="text-3xl font-bold text-gray-900 dark:text-gray-100">
//                 ₹{(approvedAmount / 100).toFixed(2)}
//               </div>
//             </div>
//             <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-lg flex items-center justify-center">
//               <svg className="w-6 h-6 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
//                 <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
//               </svg>
//             </div>
//           </div>
//         </Card>

//         {canGenerateInvoice && (
//           <Card padding={false} className="p-6">
//             <div className="flex items-center justify-between">
//               <div>
//                 <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
//                   Billable Ready
//                 </div>
//                 <div className="text-3xl font-bold text-gray-900 dark:text-gray-100">
//                   ₹{(billableAmount / 100).toFixed(2)}
//                 </div>
//                 <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
//                   {billableCount} expense{billableCount !== 1 ? 's' : ''}
//                 </div>
//               </div>
//               <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center">
//                 <svg className="w-6 h-6 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
//                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
//                 </svg>
//               </div>
//             </div>
//           </Card>
//         )}
//       </div>

//       {/* Filters */}
//       <Card>
//         <CardContent className="p-6">
//           <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
//             <Select
//               label="Status"
//               value={filters.status}
//               onChange={(e) => setFilters({ ...filters, status: e.target.value })}
//             >
//               <option value="ALL">All Status</option>
//               <option value="DRAFT">Draft</option>
//               <option value="SUBMITTED">Submitted</option>
//               <option value="APPROVED">Approved</option>
//               <option value="REJECTED">Rejected</option>
//               <option value="REIMBURSED">Reimbursed</option>
//             </Select>

//             <Select
//               label="Billable"
//               value={filters.billable}
//               onChange={(e) => setFilters({ ...filters, billable: e.target.value })}
//             >
//               <option value="ALL">All</option>
//               <option value="TRUE">Billable</option>
//               <option value="FALSE">Non-billable</option>
//             </Select>

//             <Select
//               label="Project"
//               value={filters.projectId}
//               onChange={(e) => setFilters({ ...filters, projectId: e.target.value })}
//             >
//               <option value="ALL">All Projects</option>
//               {projects.map(p => (
//                 <option key={p.id} value={p.id}>{p.title}</option>
//               ))}
//             </Select>

//             <Input
//               label="Start Date"
//               type="date"
//               value={filters.startDate}
//               onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
//             />

//             <Input
//               label="End Date"
//               type="date"
//               value={filters.endDate}
//               onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
//             />
//           </div>

//           {(filters.status !== 'ALL' || filters.billable !== 'ALL' || filters.projectId !== 'ALL' || filters.startDate || filters.endDate) && (
//             <div className="mt-6 flex items-center gap-2">
//               <span className="text-sm text-gray-600 dark:text-gray-400">
//                 Showing {filteredExpenses.length} of {expenses.length} expenses
//               </span>
//               <Button
//                 variant="ghost"
//                 size="sm"
//                 onClick={() => setFilters({
//                   status: 'ALL',
//                   billable: 'ALL',
//                   projectId: 'ALL',
//                   startDate: '',
//                   endDate: ''
//                 })}
//               >
//                 <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
//                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
//                 </svg>
//                 Clear Filters
//               </Button>
//             </div>
//           )}
//         </CardContent>
//       </Card>

//       {/* Expenses Table */}
//       <Card>
//         <CardHeader>
//           <div className="flex items-center justify-between">
//             <CardTitle>Expense Claims</CardTitle>
//             <div className="flex gap-2">
//               <Button variant="outline" size="sm">
//                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
//                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
//                 </svg>
//                 Filter
//               </Button>
//               <Button variant="outline" size="sm" onClick={handleExport}>
//                 <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
//                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
//                 </svg>
//                 Export
//               </Button>
//             </div>
//           </div>
//         </CardHeader>
//         <CardContent>
//           <Table
//             columns={columns}
//             data={filteredExpenses}
//             emptyMessage="No expenses yet. Submit your first expense claim to get started!"
//           />
//         </CardContent>
//       </Card>

//       {/* Submit Expense Modal */}
//       <Modal
//         isOpen={modalOpen}
//         onClose={() => {
//           setModalOpen(false);
//           resetForm();
//         }}
//         title="Submit Expense"
//         footer={
//           <>
//             <Button variant="ghost" onClick={() => setModalOpen(false)}>
//               Cancel
//             </Button>
//             <Button onClick={handleSubmit}>Submit Expense</Button>
//           </>
//         }
//       >
//         <form onSubmit={handleSubmit} className="space-y-4">
//           <Select
//             label="Project"
//             value={form.projectId}
//             onChange={(e) => setForm({ ...form, projectId: e.target.value })}
//             required
//           >
//             <option value="">Select a project</option>
//             {projects.map(p => (
//               <option key={p.id} value={p.id}>{p.title}</option>
//             ))}
//           </Select>

//           <Textarea
//             label="Description"
//             placeholder="Describe the expense"
//             value={form.description}
//             onChange={(e) => setForm({ ...form, description: e.target.value })}
//             required
//             rows={3}
//           />

//           <Input
//             label="Amount (₹)"
//             type="number"
//             step="0.01"
//             min="0.01"
//             placeholder="0.00"
//             value={form.amountCents}
//             onChange={(e) => setForm({ ...form, amountCents: e.target.value })}
//             required
//           />

//           <Checkbox
//             label="Billable to client"
//             checked={form.billable}
//             onChange={(e) => setForm({ ...form, billable: e.target.checked })}
//           />

//           <div>
//             <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
//               Receipt / Invoice
//             </label>
//             <input
//               type="file"
//               accept="image/*,.pdf"
//               onChange={handleFileChange}
//               className="block w-full text-sm text-gray-900 dark:text-gray-100
//                 bg-gray-50 dark:bg-gray-900 rounded-lg border border-gray-300 dark:border-gray-600
//                 cursor-pointer focus:outline-none file:mr-4 file:py-2 file:px-4
//                 file:rounded-lg file:border-0 file:text-sm file:font-medium
//                 file:bg-blue-50 file:text-blue-700 dark:file:bg-blue-900/30 dark:file:text-blue-400
//                 hover:file:bg-blue-100 dark:hover:file:bg-blue-900/50"
//             />
//             <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
//               PNG, JPG, or PDF (MAX. 5MB)
//             </p>

//             {/* Preview for image files */}
//             {receiptPreview && (
//               <div className="mt-3">
//                 <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Preview:</p>
//                 <img
//                   src={receiptPreview}
//                   alt="Receipt preview"
//                   className="max-w-full h-auto max-h-48 rounded-lg border border-gray-300 dark:border-gray-600"
//                 />
//               </div>
//             )}

//             {/* Show filename for PDFs */}
//             {form.receipt && form.receipt.type === 'application/pdf' && (
//               <div className="mt-3 flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
//                 <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
//                   <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
//                 </svg>
//                 <span className="font-medium">{form.receipt.name}</span>
//               </div>
//             )}
//           </div>
//         </form>
//       </Modal>
//     </div>
//   );
// }


import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useToast } from '../../components/Toast.jsx';
import { exportExpensesToCSV } from '../../utils/export.js';
import Card, { CardHeader, CardTitle, CardContent } from '../../components/Card.jsx';
import Button from '../../components/Button.jsx';
import Input, { Select, Textarea, Checkbox } from '../../components/Input.jsx';
import Modal from '../../components/Modal.jsx';
import Table from '../../components/Table.jsx';
import { StatusBadge } from '../../components/Badge.jsx';
import LoadingSpinner from '../../components/LoadingSpinner.jsx';

export default function Expenses() {
  const { user } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [expenses, setExpenses] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    projectId: '',
    description: '',
    amountCents: '',
    billable: false,
    receipt: null
  });
  const [receiptPreview, setReceiptPreview] = useState(null);
  const [ocrProcessing, setOcrProcessing] = useState(false);
  const [ocrResult, setOcrResult] = useState(null);

  // Filter states
  const [filters, setFilters] = useState({
    status: 'ALL',
    billable: 'ALL',
    projectId: 'ALL',
    startDate: '',
    endDate: ''
  });

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      const [expensesRes, projectsRes] = await Promise.all([
        api.get('/expenses'),
        api.get('/projects')
      ]);
      setExpenses(expensesRes.data.expenses || []);
      setProjects(projectsRes.data.projects || []);
    } catch (error) {
      addToast('Failed to load expenses', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    try {
      // Validate amount
      const amount = parseFloat(form.amountCents);
      if (isNaN(amount) || amount <= 0) {
        addToast('Please enter a valid amount', 'error');
        return;
      }

      // Validate description if required
      if (!form.description || !form.description.trim()) {
        addToast('Please enter a description', 'error');
        return;
      }

      const formData = new FormData();
      formData.append('projectId', form.projectId || '');
      formData.append('description', form.description.trim());
      formData.append('amountCents', amount.toString()); // Send as decimal, backend will convert to cents
      formData.append('billable', form.billable);
      if (form.receipt) {
        formData.append('receipt', form.receipt);
      }

      await api.post('/expenses', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      addToast('Expense submitted!', 'success');
      setModalOpen(false);
      resetForm();
      loadData();
    } catch (error) {
      addToast(error.response?.data?.error || 'Failed to submit expense', 'error');
    }
  }

  function resetForm() {
    setForm({
      projectId: '',
      description: '',
      amountCents: '',
      billable: false,
      receipt: null
    });
    setReceiptPreview(null);
    setOcrResult(null);
  }

  function handleFileChange(e) {
    const file = e.target.files[0];
    if (file) {
      setForm({ ...form, receipt: file });
      setOcrResult(null); // Reset OCR result when new file is selected

      // Create preview for images
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setReceiptPreview(reader.result);
        };
        reader.readAsDataURL(file);
      } else {
        setReceiptPreview(null);
      }
    }
  }

  async function handleOcrExtract() {
    if (!form.receipt) {
      addToast('Please select a receipt image first', 'error');
      return;
    }

    if (!form.receipt.type.startsWith('image/')) {
      addToast('OCR only works with image files (JPEG, PNG)', 'error');
      return;
    }

    try {
      setOcrProcessing(true);
      console.log('Starting OCR processing for file:', form.receipt.name);

      const formData = new FormData();
      formData.append('receipt', form.receipt);

      console.log('Making API call to /expenses/ocr');
      const response = await api.post('/expenses/ocr', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      console.log('OCR API response:', response.data);

      if (response.data.success && response.data.extractedData) {
        const extracted = response.data.extractedData;
        setOcrResult(response.data);

        // Auto-fill form with extracted data
        setForm({
          ...form,
          description: extracted.description || extracted.merchant || '',
          amountCents: extracted.amount ? extracted.amount.toFixed(2) : '',
        });

        addToast('Receipt data extracted successfully!', 'success');
      } else {
        addToast('Could not extract data from receipt. Please fill manually.', 'warning');
      }
    } catch (error) {
      console.error('OCR error:', error);
      console.error('Error details:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
        url: error.config?.url
      });
      addToast(
        error.response?.data?.error || 'Failed to process receipt. Please fill manually.',
        'error'
      );
    } finally {
      setOcrProcessing(false);
    }
  }

  const canApprove = ['ADMIN', 'MANAGER'].includes(user?.role);
  const canMarkPaid = ['ADMIN', 'SALES'].includes(user?.role);
  const canCreateExpense = ['MEMBER', 'MANAGER', 'ADMIN'].includes(user?.role); // Employees, managers, and admins can create expenses
  const canGenerateInvoice = ['ADMIN', 'SALES', 'MANAGER'].includes(user?.role);

  // Filter expenses based on filter criteria
  const filteredExpenses = expenses.filter(expense => {
    if (filters.status !== 'ALL' && expense.status !== filters.status) return false;
    if (filters.billable !== 'ALL') {
      const isBillable = filters.billable === 'TRUE';
      if (expense.billable !== isBillable) return false;
    }
    if (filters.projectId !== 'ALL' && expense.projectId !== filters.projectId) return false;
    if (filters.startDate) {
      const expenseDate = new Date(expense.createdAt);
      const startDate = new Date(filters.startDate);
      if (expenseDate < startDate) return false;
    }
    if (filters.endDate) {
      const expenseDate = new Date(expense.createdAt);
      const endDate = new Date(filters.endDate);
      endDate.setHours(23, 59, 59);
      if (expenseDate > endDate) return false;
    }
    return true;
  });

  const totalAmount = filteredExpenses.reduce((sum, e) => sum + e.amountCents, 0);
  const pendingAmount = filteredExpenses
    .filter(e => e.status === 'SUBMITTED')
    .reduce((sum, e) => sum + e.amountCents, 0);
  const approvedAmount = filteredExpenses
    .filter(e => e.status === 'APPROVED' || e.status === 'REIMBURSED')
    .reduce((sum, e) => sum + e.amountCents, 0);
  const billableAmount = filteredExpenses
    .filter(e => e.status === 'APPROVED' && e.billable)
    .reduce((sum, e) => sum + e.amountCents, 0);
  const billableCount = filteredExpenses
    .filter(e => e.status === 'APPROVED' && e.billable).length;

  const columns = [
    {
      header: 'Date',
      accessor: 'createdAt',
      render: (row) => new Date(row.createdAt).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      }),
    },
    {
      header: 'Submitted By',
      className: 'hidden lg:table-cell',
      render: (row) => (
        <div className="text-sm">
          <div className="font-medium text-gray-900 dark:text-gray-100">
            {row.user?.name || 'Unknown'}
          </div>
          <div className="text-gray-500 dark:text-gray-400">
            {row.user?.email || ''}
          </div>
        </div>
      ),
    },
    {
      header: 'Description',
      render: (row) => (
        <div className="max-w-xs">
          <div className="font-medium text-gray-900 dark:text-gray-100 truncate">
            {row.description || 'No description'}
          </div>
          {row.project && (
            <div className="text-sm text-gray-500 dark:text-gray-400 truncate">
              {row.project.title}
            </div>
          )}
        </div>
      ),
    },
    {
      header: 'Amount',
      accessor: 'amountCents',
      render: (row) => (
        <span className="font-semibold text-gray-900 dark:text-gray-100">
          ₹{(row.amountCents / 100).toFixed(2)}
        </span>
      ),
    },
    {
      header: 'Status',
      accessor: 'status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      header: 'Receipt',
      className: 'hidden sm:table-cell',
      render: (row) => (
        row.receiptPath ? (
          <div className="flex flex-wrap gap-1">
            <a
              href={`${import.meta.env.VITE_API_URL || 'http://localhost:4000'}${row.receiptPath}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center text-blue-600 dark:text-blue-400 hover:underline text-xs p-1 rounded"
              title="View Receipt"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
            </a>
            <a
              href={`${import.meta.env.VITE_API_URL || 'http://localhost:4000'}/api/expenses/${row.id}/receipt`}
              download
              className="inline-flex items-center text-green-600 dark:text-green-400 hover:underline text-xs p-1 rounded"
              title="Download Receipt"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            </a>
          </div>
        ) : (
          <span className="text-gray-400 text-sm">No receipt</span>
        )
      ),
    },
    {
      header: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {canApprove && row.status === 'SUBMITTED' && (
            <>
              <Button
                size="sm"
                variant="success"
                onClick={() => handleApprove(row.id, 'APPROVED')}
                className="text-xs px-2 py-1"
              >
                ✓
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => handleApprove(row.id, 'REJECTED')}
                className="text-xs px-2 py-1"
              >
                ✗
              </Button>
            </>
          )}
          {canMarkPaid && row.status === 'APPROVED' && (
            <Button
              size="sm"
              variant="primary"
              onClick={() => handleApprove(row.id, 'REIMBURSED')}
              className="text-xs px-2 py-1"
            >
              Pay
            </Button>
          )}
        </div>
      ),
    },
  ];

  async function handleApprove(id, status) {
    try {
      await api.patch(`/expenses/${id}/approve`, { status });
      addToast(`Expense ${status.toLowerCase()}!`, 'success');
      loadData();
    } catch (error) {
      addToast('Failed to update expense', 'error');
    }
  }

  async function handleSubmitForApproval(id) {
    try {
      await api.patch(`/expenses/${id}`, { status: 'SUBMITTED' });
      addToast('Expense submitted for approval!', 'success');
      loadData();
    } catch (error) {
      addToast('Failed to submit expense', 'error');
    }
  }

  function handleGoToFinancials() {
    navigate('/financials');
  }

  function handleExport() {
    try {
      const filename = `expenses-${new Date().toISOString().split('T')[0]}.csv`;
      exportExpensesToCSV(filteredExpenses, filename);
      addToast('Expenses exported successfully!', 'success');
    } catch (error) {
      addToast('Failed to export expenses', 'error');
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fadeIn max-w-full">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
            Expenses
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            {canCreateExpense
              ? 'Submit expenses for approval and reimbursement'
              : 'Review and approve expense claims from team members'
            }
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canGenerateInvoice && billableCount > 0 && (
            <Button onClick={handleGoToFinancials} variant="outline">
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Go to Financials
            </Button>
          )}
          {canCreateExpense && (
            <Button onClick={() => setModalOpen(true)}>
              <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              New Expense
            </Button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 lg:gap-6">
        <Card padding={false} className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                Total Expenses
              </div>
              <div className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                ₹{(totalAmount / 100).toFixed(2)}
              </div>
            </div>
            <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </Card>

        <Card padding={false} className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                Pending Approval
              </div>
              <div className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                ₹{(pendingAmount / 100).toFixed(2)}
              </div>
            </div>
            <div className="w-12 h-12 bg-yellow-100 dark:bg-yellow-900/30 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-yellow-600 dark:text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </Card>

        <Card padding={false} className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                Approved
              </div>
              <div className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                ₹{(approvedAmount / 100).toFixed(2)}
              </div>
            </div>
            <div className="w-12 h-12 bg-green-100 dark:bg-green-900/30 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
          </div>
        </Card>

        {canGenerateInvoice && (
          <Card padding={false} className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-gray-600 dark:text-gray-400 mb-1">
                  Billable Ready
                </div>
                <div className="text-3xl font-bold text-gray-900 dark:text-gray-100">
                  ₹{(billableAmount / 100).toFixed(2)}
                </div>
                <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  {billableCount} expense{billableCount !== 1 ? 's' : ''}
                </div>
              </div>
              <div className="w-12 h-12 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center">
                <svg className="w-6 h-6 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
            </div>
          </Card>
        )}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            <Select
              label="Status"
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            >
              <option value="ALL">All Status</option>
              <option value="DRAFT">Draft</option>
              <option value="SUBMITTED">Submitted</option>
              <option value="APPROVED">Approved</option>
              <option value="REJECTED">Rejected</option>
              <option value="REIMBURSED">Reimbursed</option>
            </Select>

            <Select
              label="Billable"
              value={filters.billable}
              onChange={(e) => setFilters({ ...filters, billable: e.target.value })}
            >
              <option value="ALL">All</option>
              <option value="TRUE">Billable</option>
              <option value="FALSE">Non-billable</option>
            </Select>

            <Select
              label="Project"
              value={filters.projectId}
              onChange={(e) => setFilters({ ...filters, projectId: e.target.value })}
            >
              <option value="ALL">All Projects</option>
              {projects.map(p => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </Select>

            <Input
              label="Start Date"
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
            />

            <Input
              label="End Date"
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
            />
          </div>

          {(filters.status !== 'ALL' || filters.billable !== 'ALL' || filters.projectId !== 'ALL' || filters.startDate || filters.endDate) && (
            <div className="mt-6 flex items-center gap-2">
              <span className="text-sm text-gray-600 dark:text-gray-400">
                Showing {filteredExpenses.length} of {expenses.length} expenses
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setFilters({
                  status: 'ALL',
                  billable: 'ALL',
                  projectId: 'ALL',
                  startDate: '',
                  endDate: ''
                })}
              >
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
                Clear Filters
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Expenses Table */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <CardTitle>Expense Claims</CardTitle>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" className="text-xs">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                </svg>
                <span className="hidden sm:inline ml-2">Filter</span>
              </Button>
              <Button variant="outline" size="sm" onClick={handleExport} className="text-xs">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <span className="hidden sm:inline ml-2">Export</span>
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table
            columns={columns}
            data={filteredExpenses}
            emptyMessage="No expenses yet. Submit your first expense claim to get started!"
          />
        </CardContent>
      </Card>

      {/* Submit Expense Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          resetForm();
        }}
        title="Submit Expense"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit}>Submit Expense</Button>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <Select
            label="Project"
            value={form.projectId}
            onChange={(e) => setForm({ ...form, projectId: e.target.value })}
            required
          >
            <option value="">Select a project</option>
            {projects.map(p => (
              <option key={p.id} value={p.id}>{p.title}</option>
            ))}
          </Select>

          <Textarea
            label="Description"
            placeholder="Describe the expense"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            required
            rows={3}
          />

          <Input
            label="Amount (₹)"
            type="number"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            value={form.amountCents}
            onChange={(e) => setForm({ ...form, amountCents: e.target.value })}
            required
          />

          <Checkbox
            label="Billable to client"
            checked={form.billable}
            onChange={(e) => setForm({ ...form, billable: e.target.checked })}
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Receipt / Invoice
            </label>
            <input
              type="file"
              accept="image/*,.pdf"
              onChange={handleFileChange}
              className="block w-full text-sm text-gray-900 dark:text-gray-100
                bg-gray-50 dark:bg-gray-900 rounded-lg border border-gray-300 dark:border-gray-600
                cursor-pointer focus:outline-none file:mr-4 file:py-2 file:px-4
                file:rounded-lg file:border-0 file:text-sm file:font-medium
                file:bg-blue-50 file:text-blue-700 dark:file:bg-blue-900/30 dark:file:text-blue-400
                hover:file:bg-blue-100 dark:hover:file:bg-blue-900/50"
            />
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              PNG, JPG, or PDF (MAX. 5MB)
            </p>

            {/* OCR Button for images */}
            {form.receipt && form.receipt.type.startsWith('image/') && (
              <div className="mt-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleOcrExtract}
                  disabled={ocrProcessing}
                  className="w-full"
                >
                  {ocrProcessing ? (
                    <>
                      <LoadingSpinner size="sm" className="mr-2" />
                      Processing Receipt...
                    </>
                  ) : (
                    <>
                      <svg
                        className="w-4 h-4 mr-2"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                        />
                      </svg>
                      Extract Data from Receipt (OCR)
                    </>
                  )}
                </Button>
              </div>
            )}

            {/* OCR Result Display */}
            {ocrResult && ocrResult.success && (
              <div className="mt-3 p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded text-sm">
                <div className="font-medium text-green-800 dark:text-green-200 mb-2">
                  ✓ Data Extracted Successfully
                </div>
                {ocrResult.extractedData.merchant && (
                  <div className="text-green-700 dark:text-green-300 mb-1">
                    <strong>Merchant:</strong> {ocrResult.extractedData.merchant}
                  </div>
                )}
                {ocrResult.extractedData.items && Array.isArray(ocrResult.extractedData.items) && ocrResult.extractedData.items.length > 0 && (
                  <div className="mt-2 mb-2">
                    <div className="font-medium text-green-800 dark:text-green-200 mb-1">
                      Items Found ({ocrResult.extractedData.items.length}):
                    </div>
                    <div className="max-h-32 overflow-y-auto space-y-1 text-xs">
                      {ocrResult.extractedData.items.slice(0, 5).map((item, idx) => (
                        <div key={idx} className="text-green-700 dark:text-green-300">
                          {item.quantity > 1 && `${item.quantity}x `}
                          {item.description || 'Item'}: ₹{((item.lineTotal || item.amount || 0)).toFixed(2)}
                        </div>
                      ))}
                      {ocrResult.extractedData.items.length > 5 && (
                        <div className="text-green-600 dark:text-green-400 italic">
                          + {ocrResult.extractedData.items.length - 5} more items
                        </div>
                      )}
                    </div>
                    {ocrResult.extractedData.itemizedTotal && (
                      <div className="mt-2 pt-2 border-t border-green-300 dark:border-green-700">
                        <div className="font-semibold text-green-800 dark:text-green-200">
                          Subtotal (Items): ₹{(ocrResult.extractedData.itemizedTotal || 0).toFixed(2)}
                        </div>
                        {ocrResult.extractedData.tax && (
                          <div className="text-green-700 dark:text-green-300 text-xs">
                            Tax: ₹{(ocrResult.extractedData.tax || 0).toFixed(2)}
                          </div>
                        )}
                        {ocrResult.extractedData.total && (
                          <div className="text-green-700 dark:text-green-300 text-xs">
                            Total (with tax): ₹{(ocrResult.extractedData.total || 0).toFixed(2)}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {ocrResult.extractedData.amount && (
                  <div className="text-green-700 dark:text-green-300 mb-1 font-semibold">
                    <strong>Expense Amount:</strong> ₹{(ocrResult.extractedData.amount || 0).toFixed(2)}
                    {ocrResult.extractedData.itemizedTotal && ocrResult.extractedData.items && Array.isArray(ocrResult.extractedData.items) && ocrResult.extractedData.items.length > 0 && (
                      <span className="text-xs ml-2">
                        (sum of {ocrResult.extractedData.items.length} items)
                      </span>
                    )}
                  </div>
                )}
                {ocrResult.extractedData.date && (
                  <div className="text-green-700 dark:text-green-300">
                    <strong>Date:</strong>{' '}
                    {new Date(ocrResult.extractedData.date).toLocaleDateString()}
                  </div>
                )}
              </div>
            )}

            {/* Preview for image files */}
            {receiptPreview && (
              <div className="mt-3">
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Preview:</p>
                <img
                  src={receiptPreview}
                  alt="Receipt preview"
                  className="max-w-full h-auto max-h-48 rounded-lg border border-gray-300 dark:border-gray-600"
                />
              </div>
            )}

            {/* Show filename for PDFs */}
            {form.receipt && form.receipt.type === 'application/pdf' && (
              <div className="mt-3 flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
                <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
                <span className="font-medium">{form.receipt.name}</span>
              </div>
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
}
