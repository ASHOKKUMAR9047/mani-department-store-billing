import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { Shop } from '../types';
import { validateGstNumber } from '../utils/validators';
import { useAuth } from '../context/AuthContext';

export const ShopSettingsPage: React.FC = () => {
  const { updateShopName } = useAuth();
  const [shop, setShop] = useState<Shop | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    shopName: '',
    address: '',
    phoneNumber: '',
    email: '',
    gstNumber: '',
    invoiceFooter: '',
  });

  useEffect(() => {
    loadShop();
  }, []);

  const loadShop = async () => {
    try {
      const data = await apiRequest<Shop>('/shops/current');
      setShop(data);
      setForm({
        shopName: data.shopName,
        address: data.address || '',
        phoneNumber: data.phoneNumber || '',
        email: data.email || '',
        gstNumber: data.gstNumber || '',
        invoiceFooter: data.invoiceFooter || '',
      });
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (form.gstNumber) {
      const gstVal = validateGstNumber(form.gstNumber);
      if (!gstVal.isValid) {
        setError(gstVal.message);
        return;
      }
    }

    setLoading(true);

    try {
      const updated = await apiRequest<Shop>('/shops/current', {
        method: 'PUT',
        body: form,
      });
      setShop(updated);
      if (updated?.shopName) {
        updateShopName(updated.shopName);
      }
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to update shop details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6">
        <div>
          <h3 className="font-bold text-base text-slate-900">Shop Profile &amp; Invoice Settings</h3>
          <p className="text-xs text-slate-500 mt-1">
            These details appear on your printed customer receipts and invoice headers.
          </p>
          {shop && (
            <p className="text-[11px] text-slate-400 mt-0.5">
              Account registered: {new Date(shop.createdAt).toLocaleDateString()}
            </p>
          )}
        </div>

        {success && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl font-bold">
            Shop details updated successfully!
          </div>
        )}

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl font-bold">
            {error}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Shop Name *</label>
              <input
                type="text"
                required
                value={form.shopName}
                onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                className="w-full px-3 py-2 text-xs font-semibold border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number *</label>
              <input
                type="text"
                required
                value={form.phoneNumber}
                onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Shop Address</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Shop number, Street, Area, City, Pin"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">GSTIN (15-Character)</label>
              <input
                type="text"
                maxLength={15}
                value={form.gstNumber}
                onChange={(e) => setForm({ ...form, gstNumber: e.target.value.toUpperCase() })}
                placeholder="e.g. 33AAAAA0000A1Z5"
                className={`w-full px-3 py-2 text-xs border rounded-lg uppercase font-mono ${
                  form.gstNumber && !validateGstNumber(form.gstNumber).isValid
                    ? 'border-amber-400 bg-amber-50/30'
                    : form.gstNumber && validateGstNumber(form.gstNumber).isValid
                    ? 'border-emerald-500 bg-emerald-50/20'
                    : 'border-slate-200'
                }`}
              />
              <p
                className={`text-[10px] mt-1 ${
                  form.gstNumber && !validateGstNumber(form.gstNumber).isValid
                    ? 'text-amber-700 font-semibold'
                    : form.gstNumber && validateGstNumber(form.gstNumber).isValid
                    ? 'text-emerald-700 font-bold'
                    : 'text-slate-400'
                }`}
              >
                {validateGstNumber(form.gstNumber).message}
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Receipt Footer Note</label>
              <input
                type="text"
                value={form.invoiceFooter}
                onChange={(e) => setForm({ ...form, invoiceFooter: e.target.value })}
                placeholder="e.g. Thank you for shopping with us!"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-4 border-t flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
            >
              {loading ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

