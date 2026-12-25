import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { Customer, CustomerPayment, PaymentMethod } from '../types';
import { IconPlus, IconCash } from '../components/Icons';
import { useLanguage } from '../context/LanguageContext';

export const CustomersPage: React.FC = () => {
  const { t } = useLanguage();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState('');
  const [onlyWithBalance, setOnlyWithBalance] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add / Edit Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [form, setForm] = useState({
    customerName: '',
    phoneNumber: '',
    email: '',
    address: '',
    gstin: '',
    creditLimit: 0,
  });

  // Payment Collection Modal
  const [showPayModal, setShowPayModal] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('Cash');
  const [payNotes, setPayNotes] = useState('');
  const [payRef, setPayRef] = useState('');
  const [customerPayments, setCustomerPayments] = useState<CustomerPayment[]>([]);

  useEffect(() => {
    loadData();
  }, [search]);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await apiRequest<Customer[]>(`/customers?search=${encodeURIComponent(search)}`);
      setCustomers(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load customers');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAdd = () => {
    setEditingCustomer(null);
    setForm({
      customerName: '',
      phoneNumber: '',
      email: '',
      address: '',
      gstin: '',
      creditLimit: 2000,
    });
    setError(null);
    setShowAddModal(true);
  };

  const handleOpenEdit = (c: Customer) => {
    setEditingCustomer(c);
    setForm({
      customerName: c.customerName,
      phoneNumber: c.phoneNumber,
      email: c.email || '',
      address: c.address || '',
      gstin: c.gstin || '',
      creditLimit: c.creditLimit,
    });
    setError(null);
    setShowAddModal(true);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.customerName.trim() || !form.phoneNumber.trim()) {
      setError('Name and phone number are required.');
      return;
    }

    try {
      if (editingCustomer) {
        await apiRequest(`/customers/${editingCustomer.id}`, {
          method: 'PUT',
          body: form,
        });
      } else {
        await apiRequest('/customers', {
          method: 'POST',
          body: form,
        });
      }
      setShowAddModal(false);
      loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to save customer.');
    }
  };

  const handleOpenPay = async (c: Customer) => {
    setSelectedCustomer(c);
    setPayAmount(c.outstandingBalance);
    setPayMethod('Cash');
    setPayNotes('');
    setPayRef('');
    setError(null);
    setShowPayModal(true);

    try {
      const history = await apiRequest<CustomerPayment[]>(`/customers/${c.id}/payments`);
      setCustomerPayments(history);
    } catch {
      setCustomerPayments([]);
    }
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) return;
    if (payAmount <= 0) {
      setError('Payment amount must be greater than zero.');
      return;
    }

    try {
      await apiRequest(`/customers/${selectedCustomer.id}/payments`, {
        method: 'POST',
        body: {
          amount: payAmount,
          paymentMethod: payMethod,
          referenceNumber: payRef || null,
          notes: payNotes || null,
        },
      });
      setShowPayModal(false);
      loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to record repayment.');
    }
  };

  const filtered = onlyWithBalance
    ? customers.filter((c) => c.outstandingBalance > 0)
    : customers;

  const totalOutstanding = customers.reduce((sum, c) => sum + c.outstandingBalance, 0);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-slate-800 text-base">{t('Customer & Khata (Credit) Directory', 'வாடிக்கையாளர் கடன் கணக்கு (Khata)')}</h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800">
              கடன் கணக்கு
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('Manage customer profiles, credit limits, and collect outstanding udhaar balances', 'வாடிக்கையாளர் கடன் வரம்பு மற்றும் பாக்கி வசூல் கணக்கு')}
          </p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="bg-amber-50 border border-amber-200 px-3.5 py-1.5 rounded-xl text-right">
            <span className="text-[10px] font-bold text-amber-700 uppercase block">{t('Total Credit Outstanding', 'மொத்த வரவேண்டிய கடன்')}</span>
            <span className="text-sm font-black text-amber-900">₹{totalOutstanding.toFixed(2)}</span>
          </div>

          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
          >
            <IconPlus className="w-4 h-4" />
            {t('Add Customer', 'புதிய வாடிக்கையாளர்')}
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by customer name or phone number..."
          className="flex-1 min-w-[240px] px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />

        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={onlyWithBalance}
            onChange={(e) => setOnlyWithBalance(e.target.checked)}
            className="rounded border-slate-300 text-indigo-600"
          />
          Show only customers with outstanding balance ({customers.filter((c) => c.outstandingBalance > 0).length})
        </label>
      </div>

      {/* Customer Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-4 py-3">Customer Name</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3 text-right">Credit Limit</th>
                <th className="px-4 py-3 text-right">Balance Due (Udhaar)</th>
                <th className="px-4 py-3">Address</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {!loading && filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    No customers found matching your criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-bold text-slate-900">{c.customerName}</td>
                    <td className="px-4 py-3 font-mono text-slate-600">{c.phoneNumber}</td>
                    <td className="px-4 py-3 text-right text-slate-500">₹{c.creditLimit.toFixed(2)}</td>
                    <td className="px-4 py-3 text-right">
                      {c.outstandingBalance > 0 ? (
                        <span className="font-black text-rose-600 bg-rose-50 px-2 py-0.5 rounded text-xs">
                          ₹{c.outstandingBalance.toFixed(2)}
                        </span>
                      ) : (
                        <span className="text-emerald-700 font-bold text-[11px] bg-emerald-50 px-2 py-0.5 rounded">
                          Cleared
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-500 max-w-xs truncate">{c.address || '-'}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {c.outstandingBalance > 0 && (
                          <button
                            onClick={() => handleOpenPay(c)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition flex items-center gap-1 shadow-xs"
                          >
                            <IconCash className="w-3.5 h-3.5" />
                            Collect
                          </button>
                        )}
                        <button
                          onClick={() => handleOpenEdit(c)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs transition"
                        >
                          Edit
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Customer Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-base text-slate-900">
                {editingCustomer ? 'Edit Customer' : 'Add New Customer'}
              </h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 font-bold">
                ✕
              </button>
            </div>

            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSaveCustomer} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Customer Name *</label>
                <input
                  type="text"
                  required
                  value={form.customerName}
                  onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                  placeholder="e.g. Ramesh Kumar"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={form.phoneNumber}
                  onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                  placeholder="e.g. 9840112233"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Credit Limit (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="100"
                  value={form.creditLimit === 0 ? '' : form.creditLimit}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setForm({ ...form, creditLimit: parseFloat(e.target.value) || 0 })}
                  placeholder="e.g. 2000"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Address / Street</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="e.g. 12 Big Street, Triplicane"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border rounded-xl text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
                >
                  Save Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Collect Payment (Settlement) Modal */}
      {showPayModal && selectedCustomer && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900">Collect Credit Payment</h3>
                <p className="text-xs text-slate-500">Customer: {selectedCustomer.customerName}</p>
              </div>
              <button onClick={() => setShowPayModal(false)} className="text-slate-400 font-bold">
                ✕
              </button>
            </div>

            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-amber-700 uppercase block">Current Due</span>
                <span className="text-base font-black text-amber-900">₹{selectedCustomer.outstandingBalance.toFixed(2)}</span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase block">Remaining After Pay</span>
                <span className="text-base font-bold text-slate-800">
                  ₹{Math.max(0, selectedCustomer.outstandingBalance - payAmount).toFixed(2)}
                </span>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSavePayment} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Amount to Collect (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={payAmount === 0 ? '' : payAmount}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setPayAmount(parseFloat(e.target.value) || 0)}
                  className="w-full px-3 py-2 text-sm font-black border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Payment Method</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Cash', 'UPI', 'Card'] as PaymentMethod[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPayMethod(m)}
                      className={`py-2 text-xs font-bold rounded-lg border transition ${
                        payMethod === m
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Notes / Voucher Reference</label>
                <input
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="e.g. Paid in cash at counter"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>

              {customerPayments.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">Recent Repayments</span>
                  <div className="max-h-28 overflow-y-auto space-y-1">
                    {customerPayments.slice(0, 5).map((cp) => (
                      <div key={cp.id} className="flex items-center justify-between text-[11px] p-1.5 bg-slate-50 rounded">
                        <span className="text-slate-500">{new Date(cp.paymentDate).toLocaleDateString()} ({cp.paymentMethod})</span>
                        <span className="font-bold text-emerald-700">₹{cp.amount.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowPayModal(false)}
                  className="px-4 py-2 border rounded-xl text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
                >
                  Confirm & Deduct Due
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
