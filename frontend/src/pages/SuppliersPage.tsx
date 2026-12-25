import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { Supplier, PaymentMethod } from '../types';
import { IconPlus, IconCash } from '../components/Icons';
import { useLanguage } from '../context/LanguageContext';

export const SuppliersPage: React.FC = () => {
  const { t } = useLanguage();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add / Edit Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [form, setForm] = useState({
    supplierName: '',
    contactPerson: '',
    phoneNumber: '',
    email: '',
    gstin: '',
    address: '',
  });

  // Payout Modal
  const [showPayModal, setShowPayModal] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI');
  const [payNotes, setPayNotes] = useState('');
  const [payRef, setPayRef] = useState('');

  useEffect(() => {
    loadData();
  }, [search]);

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await apiRequest<Supplier[]>(`/suppliers?search=${encodeURIComponent(search)}`);
      setSuppliers(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load suppliers');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenAdd = () => {
    setEditingSupplier(null);
    setForm({
      supplierName: '',
      contactPerson: '',
      phoneNumber: '',
      email: '',
      gstin: '',
      address: '',
    });
    setError(null);
    setShowAddModal(true);
  };

  const handleOpenEdit = (s: Supplier) => {
    setEditingSupplier(s);
    setForm({
      supplierName: s.supplierName,
      contactPerson: s.contactPerson || '',
      phoneNumber: s.phoneNumber,
      email: s.email || '',
      gstin: s.gstin || '',
      address: s.address || '',
    });
    setError(null);
    setShowAddModal(true);
  };

  const handleSaveSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.supplierName.trim() || !form.phoneNumber.trim()) {
      setError('Supplier name and phone number are required.');
      return;
    }

    try {
      if (editingSupplier) {
        await apiRequest(`/suppliers/${editingSupplier.id}`, {
          method: 'PUT',
          body: form,
        });
      } else {
        await apiRequest('/suppliers', {
          method: 'POST',
          body: form,
        });
      }
      setShowAddModal(false);
      loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to save supplier.');
    }
  };

  const handleOpenPay = (s: Supplier) => {
    setSelectedSupplier(s);
    setPayAmount(s.outstandingBalance);
    setPayMethod('UPI');
    setPayNotes('');
    setPayRef('');
    setError(null);
    setShowPayModal(true);
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplier) return;
    if (payAmount <= 0) {
      setError('Payout amount must be greater than zero.');
      return;
    }

    try {
      await apiRequest(`/suppliers/${selectedSupplier.id}/payments`, {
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
      setError(err.message || 'Failed to record payout.');
    }
  };

  const totalPayables = suppliers.reduce((sum, s) => sum + s.outstandingBalance, 0);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-slate-800 text-base">{t('Supplier & Vendor Payables', 'சப்ளையர் & டீலர் பாக்கி கணக்கு')}</h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 text-indigo-800">
              டீலர் பாக்கி கணக்கு
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {t('Manage wholesale distributors, track unpaid invoices, and record vendor payouts', 'மண்டி & டீலர்களுக்கு கொடுக்க வேண்டிய பாக்கித் தொகை')}
          </p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="bg-rose-50 border border-rose-200 px-3.5 py-1.5 rounded-xl text-right">
            <span className="text-[10px] font-bold text-rose-700 uppercase block">{t('Total Payables to Suppliers', 'கொடுக்க வேண்டிய மொத்த பாக்கி')}</span>
            <span className="text-sm font-black text-rose-900">₹{totalPayables.toFixed(2)}</span>
          </div>

          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
          >
            <IconPlus className="w-4 h-4" />
            {t('Add Supplier', 'புதிய சப்ளையர்')}
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by supplier name or phone number..."
          className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />
      </div>

      {/* Suppliers Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-4 py-3">Supplier / Vendor Name</th>
                <th className="px-4 py-3">Contact Person</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">GSTIN</th>
                <th className="px-4 py-3 text-right">Outstanding Due to Vendor</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {!loading && suppliers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    No suppliers recorded yet. Click "Add Supplier" to onboard your distributors.
                  </td>
                </tr>
              ) : (
                suppliers.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-bold text-slate-900">{s.supplierName}</td>
                    <td className="px-4 py-3 text-slate-600">{s.contactPerson || '-'}</td>
                    <td className="px-4 py-3 font-mono text-slate-600">{s.phoneNumber}</td>
                    <td className="px-4 py-3 font-mono text-slate-500 text-[11px]">{s.gstin || '-'}</td>
                    <td className="px-4 py-3 text-right">
                      {s.outstandingBalance > 0 ? (
                        <span className="font-black text-rose-600 bg-rose-50 px-2 py-0.5 rounded text-xs">
                          ₹{s.outstandingBalance.toFixed(2)}
                        </span>
                      ) : (
                        <span className="text-emerald-700 font-bold text-[11px] bg-emerald-50 px-2 py-0.5 rounded">
                          Paid in Full
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {s.outstandingBalance > 0 && (
                          <button
                            onClick={() => handleOpenPay(s)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition flex items-center gap-1 shadow-xs"
                          >
                            <IconCash className="w-3.5 h-3.5" />
                            Record Payout
                          </button>
                        )}
                        <button
                          onClick={() => handleOpenEdit(s)}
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

      {/* Add / Edit Supplier Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-base text-slate-900">
                {editingSupplier ? 'Edit Supplier' : 'Add New Supplier'}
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

            <form onSubmit={handleSaveSupplier} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Company / Supplier Name *</label>
                <input
                  type="text"
                  required
                  value={form.supplierName}
                  onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
                  placeholder="e.g. Aachi Masala Foods Ltd"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Contact Person</label>
                <input
                  type="text"
                  value={form.contactPerson}
                  onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                  placeholder="e.g. Govindaraj (Area Sales Mgr)"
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
                  placeholder="e.g. 9841000111"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">GSTIN Number</label>
                <input
                  type="text"
                  value={form.gstin}
                  onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                  placeholder="e.g. 33AAAAA0000A1Z5"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Address / Depot</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="e.g. Madhavaram Depot, Chennai"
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
                  Save Supplier
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Payout Modal */}
      {showPayModal && selectedSupplier && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900">Record Payout to Supplier</h3>
                <p className="text-xs text-slate-500">Supplier: {selectedSupplier.supplierName}</p>
              </div>
              <button onClick={() => setShowPayModal(false)} className="text-slate-400 font-bold">
                ✕
              </button>
            </div>

            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-rose-700 uppercase block">Total Due to Supplier</span>
                <span className="text-base font-black text-rose-900">₹{selectedSupplier.outstandingBalance.toFixed(2)}</span>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase block">Remaining Balance</span>
                <span className="text-base font-bold text-slate-800">
                  ₹{Math.max(0, selectedSupplier.outstandingBalance - payAmount).toFixed(2)}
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
                <label className="block text-xs font-bold text-slate-700 mb-1">Payout Amount (₹) *</label>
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
                  {(['UPI', 'Card', 'Cash'] as PaymentMethod[]).map((m) => (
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
                <label className="block text-xs font-bold text-slate-700 mb-1">NEFT / Cheque / Ref Number</label>
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="e.g. UTR-99882211 or Cheque 004122"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono"
                />
              </div>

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
                  Confirm Payout
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
