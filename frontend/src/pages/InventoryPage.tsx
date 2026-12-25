import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { CurrentStockItem, StockTransaction, StockTransactionType } from '../types';
import { IconSearch } from '../components/Icons';
import { useLanguage } from '../context/LanguageContext';

export const InventoryPage: React.FC = () => {
  const { t } = useLanguage();
  const [stock, setStock] = useState<CurrentStockItem[]>([]);
  const [search, setSearch] = useState('');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [showAdjustModal, setShowAdjustModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<CurrentStockItem | null>(null);
  const [history, setHistory] = useState<StockTransaction[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Adjustment Form
  const [adjForm, setAdjForm] = useState<{
    quantity: number;
    adjustmentType: StockTransactionType;
    reason: string;
  }>({
    quantity: 1,
    adjustmentType: 'Damage',
    reason: '',
  });

  useEffect(() => {
    loadStock();
  }, [lowStockOnly]);

  const loadStock = async () => {
    try {
      const data = await apiRequest<CurrentStockItem[]>(`/inventory?lowStockOnly=${lowStockOnly}`);
      setStock(data);
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleOpenAdjust = (item: CurrentStockItem) => {
    setSelectedProduct(item);
    setAdjForm({ quantity: 1, adjustmentType: 'Damage', reason: '' });
    setError(null);
    setShowAdjustModal(true);
  };

  const handleOpenHistory = async (item: CurrentStockItem) => {
    setSelectedProduct(item);
    try {
      const data = await apiRequest<StockTransaction[]>(`/inventory/${item.productId}/history`);
      setHistory(data);
      setShowHistoryModal(true);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleSaveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    if (!adjForm.reason.trim()) {
      setError('Please provide a reason for the adjustment.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await apiRequest('/inventory/adjustments', {
        method: 'POST',
        body: {
          productId: selectedProduct.productId,
          quantity: adjForm.quantity,
          adjustmentType: adjForm.adjustmentType,
          reason: adjForm.reason.trim(),
        },
      });
      setShowAdjustModal(false);
      loadStock();
    } catch (err: any) {
      setError(err.message || 'Failed to adjust stock.');
    } finally {
      setLoading(false);
    }
  };

  const filtered = stock.filter(
    (s) =>
      s.productName.toLowerCase().includes(search.toLowerCase()) ||
      (s.sku && s.sku.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          <div className="relative w-full sm:w-72">
            <IconSearch className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder={t('Search by product or SKU...', 'பொருள் அல்லது SKU மூலம் தேடவும்...')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-3 py-2 text-xs font-medium border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 bg-slate-50 px-3 py-2 rounded-lg border border-slate-200">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(e) => setLowStockOnly(e.target.checked)}
              className="rounded text-rose-600 focus:ring-rose-500"
            />
            <span>{t('Show Low Stock Only', 'குறைந்த சரக்கு மட்டும் காட்டு')}</span>
          </label>
        </div>

        <div className="text-xs text-slate-500">
          {t('Showing', 'மொத்தம்')} <strong>{filtered.length}</strong> {t('items in inventory', 'பொருட்கள் இருப்பில்')}
        </div>
      </div>

      {/* Stock Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-4 py-3">{t('Product Name', 'பொருளின் பெயர்')}</th>
                <th className="px-4 py-3">{t('Category', 'வகை')}</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3 text-right">{t('Available Stock', 'கையிருப்பு')}</th>
                <th className="px-4 py-3 text-right">{t('Min Alert Level', 'குறைந்தபட்ச அளவு')}</th>
                <th className="px-4 py-3 text-center">{t('Status', 'நிலை')}</th>
                <th className="px-4 py-3 text-right">{t('Stock Valuation', 'சரக்கு மதிப்பு')}</th>
                <th className="px-4 py-3 text-right">{t('Actions', 'செயல்')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-slate-400">
                    No matching inventory items.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.productId} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-800">{item.productName}</td>
                    <td className="px-4 py-3 text-slate-500">{item.categoryName}</td>
                    <td className="px-4 py-3 font-mono text-slate-600">{item.sku || '-'}</td>
                    <td className="px-4 py-3 text-right">
                      <span className="font-bold text-slate-900 text-sm">
                        {item.currentStock} {item.unitName}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-slate-500">{item.minimumStock}</td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          item.currentStock <= 0
                            ? 'bg-rose-100 text-rose-800'
                            : item.isLowStock
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {item.currentStock <= 0
                          ? t('Out of Stock', 'இருப்பு இல்லை')
                          : item.isLowStock
                          ? t('Low Stock', 'குறைவு')
                          : t('Good', 'சரி')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-700">
                      ₹{(item.currentStock * item.purchasePrice).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        onClick={() => handleOpenAdjust(item)}
                        className="text-xs font-bold text-indigo-600 hover:text-indigo-800"
                      >
                        {t('Adjust', 'திருத்து / சேதம்')}
                      </button>
                      <button
                        onClick={() => handleOpenHistory(item)}
                        className="text-xs font-bold text-slate-600 hover:text-slate-800"
                      >
                        {t('History', 'வரலாறு')}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stock Adjustment Modal */}
      {showAdjustModal && selectedProduct && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-base text-slate-900">Adjust Stock</h3>
              <button onClick={() => setShowAdjustModal(false)} className="text-slate-400 font-bold">
                ✕
              </button>
            </div>

            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg font-medium">
                {error}
              </div>
            )}

            <div className="p-3 bg-slate-50 rounded-xl text-xs space-y-1">
              <p className="text-slate-500">Product: <strong className="text-slate-800">{selectedProduct.productName}</strong></p>
              <p className="text-slate-500">Current Stock: <strong className="text-emerald-700">{selectedProduct.currentStock} {selectedProduct.unitName}</strong></p>
            </div>

            <form onSubmit={handleSaveAdjustment} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Adjustment Type *</label>
                <select
                  value={adjForm.adjustmentType}
                  onChange={(e) => setAdjForm({ ...adjForm, adjustmentType: e.target.value as StockTransactionType })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white"
                >
                  <option value="Damage">Damage (Stock Out)</option>
                  <option value="MissingStock">Missing Stock (Stock Out)</option>
                  <option value="Adjustment">Stock Increase (Manual Found)</option>
                  <option value="PhysicalStockCorrection">Physical Stock Correction</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Quantity ({selectedProduct.unitName}) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={adjForm.quantity === 0 ? '' : adjForm.quantity}
                  onFocus={(e) => e.target.select()}
                  onChange={(e) => setAdjForm({ ...adjForm, quantity: parseFloat(e.target.value) || 0 })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Reason / Notes *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Broken packet during display, water damage"
                  value={adjForm.reason}
                  onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowAdjustModal(false)}
                  className="px-4 py-2 border rounded-xl text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
                >
                  {loading ? 'Saving...' : 'Apply Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock History Audit Modal */}
      {showHistoryModal && selectedProduct && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900">Stock Movement Audit Trail</h3>
                <p className="text-xs text-slate-500">{selectedProduct.productName} ({selectedProduct.unitName})</p>
              </div>
              <button onClick={() => setShowHistoryModal(false)} className="text-slate-400 font-bold">
                ✕
              </button>
            </div>

            <div className="max-h-[420px] overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b">
                  <tr>
                    <th className="px-3 py-2.5">Date &amp; Time</th>
                    <th className="px-3 py-2.5">Type</th>
                    <th className="px-3 py-2.5 text-right">In</th>
                    <th className="px-3 py-2.5 text-right">Out</th>
                    <th className="px-3 py-2.5 text-right">Balance</th>
                    <th className="px-3 py-2.5">Notes</th>
                    <th className="px-3 py-2.5">User</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {history.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-4 text-center text-slate-400">
                        No transactions recorded.
                      </td>
                    </tr>
                  ) : (
                    history.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 text-slate-500 whitespace-nowrap">
                          {new Date(tx.createdAt).toLocaleString()}
                        </td>
                        <td className="px-3 py-2 font-bold text-slate-800">{tx.transactionType}</td>
                        <td className="px-3 py-2 text-right text-emerald-600 font-bold">
                          {tx.quantityIn > 0 ? `+${tx.quantityIn}` : '-'}
                        </td>
                        <td className="px-3 py-2 text-right text-rose-600 font-bold">
                          {tx.quantityOut > 0 ? `-${tx.quantityOut}` : '-'}
                        </td>
                        <td className="px-3 py-2 text-right font-black text-slate-900">{tx.balanceAfter}</td>
                        <td className="px-3 py-2 text-slate-500 truncate max-w-[200px]">{tx.notes || '-'}</td>
                        <td className="px-3 py-2 text-slate-600">{tx.createdByName}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-3 border-t">
              <button
                onClick={() => setShowHistoryModal(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

