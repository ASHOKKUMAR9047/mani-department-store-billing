import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { Shop } from '../types';
import { IconPlus, IconEdit, IconTrash } from '../components/Icons';
import { validateGstNumber } from '../utils/validators';

export const ShopsPage: React.FC = () => {
  const [shops, setShops] = useState<Shop[]>([]);
  const [loadingShops, setLoadingShops] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editShop, setEditShop] = useState<Shop | null>(null);
  const [deleteConfirmShop, setDeleteConfirmShop] = useState<Shop | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Create Form State
  const [createForm, setCreateForm] = useState({
    shopName: '',
    address: '',
    phoneNumber: '',
    email: '',
    gstNumber: '',
    ownerName: '',
    ownerUsername: '',
    ownerPassword: '',
  });

  // Edit Form State
  const [editForm, setEditForm] = useState({
    shopName: '',
    address: '',
    phoneNumber: '',
    email: '',
    gstNumber: '',
    invoiceFooter: '',
    isActive: true,
  });

  useEffect(() => {
    loadShops();
  }, []);

  const loadShops = async () => {
    setLoadingShops(true);
    try {
      const data = await apiRequest<Shop[]>('/shops');
      setShops(data);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoadingShops(false);
    }
  };

  const handleOpenEdit = (shop: Shop) => {
    setEditShop(shop);
    setEditForm({
      shopName: shop.shopName,
      address: shop.address || '',
      phoneNumber: shop.phoneNumber,
      email: shop.email || '',
      gstNumber: shop.gstNumber || '',
      invoiceFooter: shop.invoiceFooter || '',
      isActive: shop.isActive,
    });
    setError(null);
  };

  const handleCreateShop = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Validate GSTIN if entered
    if (createForm.gstNumber) {
      const gstValidation = validateGstNumber(createForm.gstNumber);
      if (!gstValidation.isValid) {
        setError(gstValidation.message);
        return;
      }
    }

    setLoading(true);
    try {
      await apiRequest('/shops', {
        method: 'POST',
        body: createForm,
      });
      const ownerUser = createForm.ownerUsername;
      const ownerPass = createForm.ownerPassword;
      const sName = createForm.shopName;
      setShowCreateModal(false);
      setCreateForm({
        shopName: '',
        address: '',
        phoneNumber: '',
        email: '',
        gstNumber: '',
        ownerName: '',
        ownerUsername: '',
        ownerPassword: '',
      });
      setActionSuccess(`Shop '${sName}' created successfully! Owner Login -> Username: ${ownerUser} | Password: ${ownerPass}`);
      setTimeout(() => setActionSuccess(null), 12000);
      loadShops();
    } catch (err: any) {
      setError(err.message || 'Failed to create shop.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateShop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editShop) return;
    setError(null);

    // Validate GSTIN if entered
    if (editForm.gstNumber) {
      const gstValidation = validateGstNumber(editForm.gstNumber);
      if (!gstValidation.isValid) {
        setError(gstValidation.message);
        return;
      }
    }

    setLoading(true);
    try {
      await apiRequest(`/shops/${editShop.id}`, {
        method: 'PUT',
        body: editForm,
      });
      setEditShop(null);
      setActionSuccess(`Shop '${editForm.shopName}' updated successfully!`);
      setTimeout(() => setActionSuccess(null), 4000);
      loadShops();
    } catch (err: any) {
      setError(err.message || 'Failed to update shop.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (shop: Shop) => {
    try {
      await apiRequest(`/shops/${shop.id}/toggle-status`, { method: 'PATCH' });
      setActionSuccess(`Shop '${shop.shopName}' is now ${!shop.isActive ? 'Active' : 'Inactive'}.`);
      setTimeout(() => setActionSuccess(null), 3000);
      loadShops();
    } catch (err: any) {
      alert(err.message || 'Failed to update shop status.');
    }
  };

  const handleDeleteShop = async () => {
    if (!deleteConfirmShop) return;
    setLoading(true);
    try {
      await apiRequest(`/shops/${deleteConfirmShop.id}`, { method: 'DELETE' });
      setDeleteConfirmShop(null);
      setActionSuccess(`Shop '${deleteConfirmShop.shopName}' was deleted.`);
      setTimeout(() => setActionSuccess(null), 4000);
      loadShops();
    } catch (err: any) {
      alert(err.message || 'Failed to delete shop.');
    } finally {
      setLoading(false);
    }
  };

  const createGstValidation = validateGstNumber(createForm.gstNumber);
  const editGstValidation = validateGstNumber(editForm.gstNumber);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Top Header Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-slate-800 text-base">Platform Shops Registry</h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
              {shops.length} {shops.length === 1 ? 'Shop' : 'Shops'}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Super Admin multi-shop onboarding, profile editing, and GSTIN management
          </p>
        </div>
        <button
          onClick={() => {
            setError(null);
            setShowCreateModal(true);
          }}
          className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
        >
          <IconPlus className="w-4 h-4" />
          Onboard New Shop
        </button>
      </div>

      {actionSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl font-bold flex items-center justify-between">
          <span>{actionSuccess}</span>
          <button onClick={() => setActionSuccess(null)} className="text-emerald-600 font-black">✕</button>
        </div>
      )}

      {/* Shops Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {loadingShops ? (
          <div className="p-12 text-center text-xs text-slate-400">Loading shops registry...</div>
        ) : shops.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
              🏪
            </div>
            <h4 className="text-sm font-bold text-slate-700">No Shops Registered Yet</h4>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              All demo data has been cleaned. You can now onboard your first retail shop and test the full multi-tenant flow!
            </p>
            <button
              onClick={() => {
                setError(null);
                setShowCreateModal(true);
              }}
              className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
            >
              <IconPlus className="w-4 h-4" />
              Onboard First Shop
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b">
                <tr>
                  <th className="px-4 py-3">Shop Name</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">GSTIN</th>
                  <th className="px-4 py-3">Address</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {shops.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 transition">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{s.shopName}</div>
                      {s.email && <div className="text-[11px] text-slate-400">{s.email}</div>}
                    </td>
                    <td className="px-4 py-3 text-slate-700 font-mono">{s.phoneNumber}</td>
                    <td className="px-4 py-3 font-mono">
                      {s.gstNumber ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-800 font-bold text-[11px]">
                          {s.gstNumber}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">Not set</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-500 max-w-xs truncate">{s.address || '-'}</td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => handleToggleStatus(s)}
                        title="Click to toggle status"
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition ${
                          s.isActive
                            ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-800'
                            : 'bg-rose-100 hover:bg-rose-200 text-rose-800'
                        }`}
                      >
                        {s.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => handleOpenEdit(s)}
                          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs transition"
                          title="Edit Shop Details"
                        >
                          <IconEdit className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          onClick={() => setDeleteConfirmShop(s)}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 transition"
                          title="Delete Shop"
                        >
                          <IconTrash className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Onboard New Shop Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900">Onboard New Retail Shop</h3>
                <p className="text-xs text-slate-500">Create new shop profile and owner credentials</p>
              </div>
              <button onClick={() => setShowCreateModal(false)} className="text-slate-400 font-bold hover:text-slate-600">
                ✕
              </button>
            </div>

            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleCreateShop} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Shop Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ashok Department Store"
                    value={createForm.shopName}
                    onChange={(e) => setCreateForm({ ...createForm, shopName: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 9876543210"
                    value={createForm.phoneNumber}
                    onChange={(e) => setCreateForm({ ...createForm, phoneNumber: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    GSTIN (15-Character)
                  </label>
                  <input
                    type="text"
                    maxLength={15}
                    placeholder="e.g. 33AAAAA0000A1Z5"
                    value={createForm.gstNumber}
                    onChange={(e) => setCreateForm({ ...createForm, gstNumber: e.target.value.toUpperCase() })}
                    className={`w-full px-3 py-2 text-xs border rounded-lg uppercase font-mono ${
                      createForm.gstNumber && !createGstValidation.isValid
                        ? 'border-amber-400 bg-amber-50/30'
                        : createForm.gstNumber && createGstValidation.isValid
                        ? 'border-emerald-500 bg-emerald-50/20'
                        : 'border-slate-200'
                    }`}
                  />
                  <p
                    className={`text-[10px] mt-1 ${
                      createForm.gstNumber && !createGstValidation.isValid
                        ? 'text-amber-700 font-semibold'
                        : createForm.gstNumber && createGstValidation.isValid
                        ? 'text-emerald-700 font-bold'
                        : 'text-slate-400'
                    }`}
                  >
                    {createGstValidation.message}
                  </p>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Shop Address</label>
                  <input
                    type="text"
                    placeholder="e.g. 10 Main Street, Market Road"
                    value={createForm.address}
                    onChange={(e) => setCreateForm({ ...createForm, address: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>

                <div className="sm:col-span-2 pt-2 border-t">
                  <p className="text-xs font-bold text-indigo-700 uppercase tracking-wider mb-2">
                    Initial Shop Owner Credentials
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Owner Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ashok Kumar"
                    value={createForm.ownerName}
                    onChange={(e) => setCreateForm({ ...createForm, ownerName: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Login Username *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ashok_owner"
                    value={createForm.ownerUsername}
                    onChange={(e) => setCreateForm({ ...createForm, ownerUsername: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg font-mono"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Initial Password *</label>
                  <input
                    type="password"
                    required
                    placeholder="••••••••"
                    value={createForm.ownerPassword}
                    onChange={(e) => setCreateForm({ ...createForm, ownerPassword: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 border rounded-xl text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
                >
                  {loading ? 'Creating...' : 'Create Shop & Owner Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Shop Modal (Super Admin) */}
      {editShop && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900">Edit Shop Profile</h3>
                <p className="text-xs text-slate-500">Modify details for '{editShop.shopName}'</p>
              </div>
              <button onClick={() => setEditShop(null)} className="text-slate-400 font-bold hover:text-slate-600">
                ✕
              </button>
            </div>

            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleUpdateShop} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Shop Name *</label>
                  <input
                    type="text"
                    required
                    value={editForm.shopName}
                    onChange={(e) => setEditForm({ ...editForm, shopName: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number *</label>
                  <input
                    type="text"
                    required
                    value={editForm.phoneNumber}
                    onChange={(e) => setEditForm({ ...editForm, phoneNumber: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    GSTIN (15-Character)
                  </label>
                  <input
                    type="text"
                    maxLength={15}
                    placeholder="e.g. 33AAAAA0000A1Z5"
                    value={editForm.gstNumber}
                    onChange={(e) => setEditForm({ ...editForm, gstNumber: e.target.value.toUpperCase() })}
                    className={`w-full px-3 py-2 text-xs border rounded-lg uppercase font-mono ${
                      editForm.gstNumber && !editGstValidation.isValid
                        ? 'border-amber-400 bg-amber-50/30'
                        : editForm.gstNumber && editGstValidation.isValid
                        ? 'border-emerald-500 bg-emerald-50/20'
                        : 'border-slate-200'
                    }`}
                  />
                  <p
                    className={`text-[10px] mt-1 ${
                      editForm.gstNumber && !editGstValidation.isValid
                        ? 'text-amber-700 font-semibold'
                        : editForm.gstNumber && editGstValidation.isValid
                        ? 'text-emerald-700 font-bold'
                        : 'text-slate-400'
                    }`}
                  >
                    {editGstValidation.message}
                  </p>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Shop Address</label>
                  <input
                    type="text"
                    value={editForm.address}
                    onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Invoice Receipt Footer Note</label>
                  <input
                    type="text"
                    placeholder="e.g. Thank you for shopping with us!"
                    value={editForm.invoiceFooter}
                    onChange={(e) => setEditForm({ ...editForm, invoiceFooter: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                  />
                </div>

                <div className="sm:col-span-2 flex items-center gap-2 pt-2">
                  <input
                    type="checkbox"
                    id="edit_isActive"
                    checked={editForm.isActive}
                    onChange={(e) => setEditForm({ ...editForm, isActive: e.target.checked })}
                    className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4"
                  />
                  <label htmlFor="edit_isActive" className="text-xs font-bold text-slate-800 cursor-pointer">
                    Shop is Active (allows staff login and POS billing)
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setEditShop(null)}
                  className="px-4 py-2 border rounded-xl text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
                >
                  {loading ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmShop && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <IconTrash className="w-5 h-5" />
            </div>
            <div className="text-center">
              <h3 className="font-bold text-base text-slate-900">Delete Shop?</h3>
              <p className="text-xs text-slate-500 mt-1">
                Are you sure you want to permanently delete <strong className="text-slate-800">'{deleteConfirmShop.shopName}'</strong>?
                All associated staff accounts, products, and records for this shop will be permanently removed.
              </p>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmShop(null)}
                className="flex-1 px-4 py-2 border rounded-xl text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteShop}
                disabled={loading}
                className="flex-1 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
              >
                {loading ? 'Deleting...' : 'Yes, Delete Shop'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
