import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { Purchase, Product, Unit } from '../types';
import { IconPlus, IconTrash } from '../components/Icons';
import { useLanguage } from '../context/LanguageContext';

export const PurchasesPage: React.FC = () => {
  const { t } = useLanguage();
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingPurchaseId, setEditingPurchaseId] = useState<string | null>(null);
  const [supplierName, setSupplierName] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().split('T')[0]);
  const [items, setItems] = useState<{ productId: string; quantity: number; unitId: number; unitPrice: number }[]>([]);
  const [scanQuery, setScanQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [purs, prods, unts] = await Promise.all([
        apiRequest<Purchase[]>('/purchases'),
        apiRequest<Product[]>('/products?activeOnly=true'),
        apiRequest<Unit[]>('/units'),
      ]);
      setPurchases(purs);
      setProducts(prods);
      setUnits(unts);
    } catch (err: any) {
      console.error(err);
    }
  };

  // Distinct list of suppliers from previous purchases
  const existingSuppliers = Array.from(
    new Set(purchases.map((p) => p.supplierName?.trim()).filter(Boolean) as string[])
  );

  const getProductPurchaseRate = (prod: Product) => {
    if (prod.purchaseUnitId !== prod.salesUnitId && prod.conversionQuantity > 0) {
      return parseFloat((prod.purchasePrice * prod.conversionQuantity).toFixed(2));
    }
    return prod.purchasePrice;
  };

  const handleOpenNew = () => {
    setEditingPurchaseId(null);
    setSupplierName('');
    setPurchaseDate(new Date().toISOString().split('T')[0]);
    setError(null);
    if (products.length > 0) {
      const firstProd = products[0];
      setItems([{
        productId: firstProd.id,
        quantity: 1,
        unitId: firstProd.purchaseUnitId,
        unitPrice: getProductPurchaseRate(firstProd),
      }]);
    } else {
      setItems([]);
    }
    setShowModal(true);
  };

  const handleOpenEdit = (p: Purchase) => {
    setEditingPurchaseId(p.id);
    setSupplierName(p.supplierName || '');
    setPurchaseDate(p.purchaseDate ? p.purchaseDate.split('T')[0] : new Date().toISOString().split('T')[0]);
    setError(null);
    setItems(
      p.items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
        unitId: i.unitId,
        unitPrice: i.unitPrice,
      }))
    );
    setShowModal(true);
  };

  const handleAddItem = () => {
    if (products.length === 0) return;
    const firstProd = products[0];
    setItems((prev) => [
      ...prev,
      {
        productId: firstProd.id,
        quantity: 1,
        unitId: firstProd.purchaseUnitId,
        unitPrice: getProductPurchaseRate(firstProd),
      },
    ]);
  };

  const handleRemoveItem = (idx: number) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleScanAddProduct = (query: string) => {
    const q = query.trim().toLowerCase();
    if (!q) return;

    // Match by Barcode, then SKU, then Name
    let match = products.find((p) => p.barcode && p.barcode.toLowerCase() === q);
    if (!match) {
      match = products.find((p) => p.sku && p.sku.toLowerCase() === q);
    }
    if (!match) {
      match = products.find((p) => p.productName.toLowerCase().includes(q));
    }

    if (match) {
      setItems((prev) => {
        const existIdx = prev.findIndex((i) => i.productId === match!.id);
        if (existIdx >= 0) {
          const updated = [...prev];
          updated[existIdx] = { ...updated[existIdx], quantity: updated[existIdx].quantity + 1 };
          return updated;
        } else {
          return [
            ...prev,
            {
              productId: match!.id,
              quantity: 1,
              unitId: match!.purchaseUnitId,
              unitPrice: getProductPurchaseRate(match!),
            },
          ];
        }
      });
      setScanQuery('');
      setError(null);
    } else {
      setError(`Product not found for '${query}'. Please add the product in Products master first.`);
    }
  };

  const handleSavePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      setError('Please add at least one product.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      if (editingPurchaseId) {
        await apiRequest(`/purchases/${editingPurchaseId}`, {
          method: 'PUT',
          body: {
            supplierName: supplierName.trim() || null,
            purchaseDate: new Date(purchaseDate).toISOString(),
            items,
          },
        });
      } else {
        await apiRequest('/purchases', {
          method: 'POST',
          body: {
            supplierName: supplierName.trim() || null,
            purchaseDate: new Date(purchaseDate).toISOString(),
            items,
          },
        });
      }
      setShowModal(false);
      loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to record purchase.');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelPurchase = async (id: string, num: string) => {
    if (!window.confirm(`Are you sure you want to cancel purchase ${num}? Stock will be reversed automatically.`)) {
      return;
    }
    try {
      await apiRequest(`/purchases/${id}/cancel`, { method: 'POST' });
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <h3 className="font-bold text-slate-800 text-sm">{t('Purchase Inward Register', 'சரக்கு கொள்முதல் பதிவேடு')}</h3>
          <p className="text-xs text-slate-500">{t('Record supplier purchases and auto-increase stock', 'சரக்கு வாங்கும்போது ஸ்டாக் தானாக ஏறும்')}</p>
        </div>
        <button
          onClick={handleOpenNew}
          className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-xs transition"
        >
          <IconPlus className="w-4 h-4" />
          {t('New Purchase Entry', 'புதிய கொள்முதல் பதிவு')}
        </button>
      </div>

      {/* Purchases Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-4 py-3">{t('Purchase #', 'ரசீது எண்')}</th>
                <th className="px-4 py-3">{t('Date', 'தேதி')}</th>
                <th className="px-4 py-3">{t('Supplier', 'சப்ளையர்')}</th>
                <th className="px-4 py-3">{t('Items Summary', 'பொருட்கள் விபரம்')}</th>
                <th className="px-4 py-3 text-right">{t('Total Amount', 'மொத்த தொகை')}</th>
                <th className="px-4 py-3 text-center">{t('Status', 'நிலை')}</th>
                <th className="px-4 py-3 text-right">{t('Action', 'செயல்')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {purchases.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-6 text-center text-slate-400">
                    No purchases recorded yet.
                  </td>
                </tr>
              ) : (
                purchases.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-bold text-slate-800">{p.purchaseNumber}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {new Date(p.purchaseDate).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-slate-700 font-semibold">{p.supplierName || 'Cash Supplier'}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {p.items.map((i) => `${i.productName} (${i.quantity} ${i.unitName})`).join(', ')}
                    </td>
                    <td className="px-4 py-3 text-right font-black text-slate-900">
                      ₹{p.totalAmount.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                          p.status === 'Completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {p.status === 'Completed' && (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleOpenEdit(p)}
                            className="px-2 py-0.5 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs transition"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleCancelPurchase(p.id, p.purchaseNumber)}
                            className="px-2 py-0.5 rounded bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold text-xs transition"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New / Edit Purchase Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-base text-slate-900">
                {editingPurchaseId ? 'Edit Purchase Invoice' : 'Record New Purchase'}
              </h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 font-bold">
                ✕
              </button>
            </div>

            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSavePurchase} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Supplier / Vendor Name
                  </label>
                  <input
                    type="text"
                    list="supplier-suggestions"
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    placeholder="e.g. Aachi Spices Distributor"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <datalist id="supplier-suggestions">
                    {existingSuppliers.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                  {existingSuppliers.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                      <span className="text-[10px] text-slate-400 font-semibold">Saved Suppliers:</span>
                      {existingSuppliers.slice(0, 4).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setSupplierName(s)}
                          className="text-[10px] font-bold px-2 py-0.5 bg-slate-100 hover:bg-indigo-100 text-slate-600 hover:text-indigo-700 rounded transition"
                        >
                          + {s}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Purchase Date *</label>
                  <input
                    type="date"
                    required
                    value={purchaseDate}
                    onChange={(e) => setPurchaseDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              {/* Items Table */}
              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-xs text-slate-700 uppercase">Purchased Items ({items.length})</h4>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="text-xs font-bold text-indigo-600 hover:text-indigo-800"
                  >
                    + Add Product Line
                  </button>
                </div>

                {/* Fast Barcode / SKU Scanner for Inward */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Scan Barcode or type SKU to quickly add purchased item..."
                    value={scanQuery}
                    onChange={(e) => setScanQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleScanAddProduct(scanQuery);
                      }
                    }}
                    className="flex-1 px-3 py-1.5 text-xs border border-indigo-200 rounded-lg bg-white font-medium focus:ring-2 focus:ring-indigo-500/20"
                  />
                  <button
                    type="button"
                    onClick={() => handleScanAddProduct(scanQuery)}
                    className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg shadow-xs transition"
                  >
                    Scan / Add
                  </button>
                </div>

                <div className="space-y-2">
                  {items.map((item, idx) => (
                    <div key={idx} className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-white p-2.5 rounded-lg border border-slate-200">
                      <select
                        value={item.productId}
                        onChange={(e) => {
                          const prod = products.find((p) => p.id === e.target.value);
                          if (prod) {
                            const newItems = [...items];
                            newItems[idx] = {
                              ...newItems[idx],
                              productId: prod.id,
                              unitId: prod.purchaseUnitId,
                              unitPrice: getProductPurchaseRate(prod),
                            };
                            setItems(newItems);
                          }
                        }}
                        className="flex-1 min-w-[140px] px-2 py-1.5 text-xs border border-slate-200 rounded bg-white"
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.productName} (1 {p.purchaseUnitName} = {p.conversionQuantity} {p.salesUnitName})
                          </option>
                        ))}
                      </select>

                      <div className="w-20">
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          required
                          placeholder="Qty"
                          value={item.quantity === 0 ? '' : item.quantity}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => {
                            const newItems = [...items];
                            newItems[idx].quantity = parseFloat(e.target.value) || 0;
                            setItems(newItems);
                          }}
                          className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded text-center font-bold"
                        />
                      </div>

                      <select
                        value={item.unitId}
                        onChange={(e) => {
                          const newItems = [...items];
                          newItems[idx].unitId = parseInt(e.target.value);
                          setItems(newItems);
                        }}
                        className="w-24 px-2 py-1.5 text-xs border border-slate-200 rounded bg-white"
                      >
                        {units.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.unitName}
                          </option>
                        ))}
                      </select>

                      <div className="w-24">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          required
                          placeholder="Unit Price"
                          value={item.unitPrice === 0 ? '' : item.unitPrice}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => {
                            const newItems = [...items];
                            newItems[idx].unitPrice = parseFloat(e.target.value) || 0;
                            setItems(newItems);
                          }}
                          className="w-full px-2 py-1.5 text-xs border border-slate-200 rounded text-right font-bold"
                        />
                      </div>

                      <div className="w-20 text-right font-black text-xs text-slate-800">
                        ₹{(item.quantity * item.unitPrice).toFixed(2)}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveItem(idx)}
                        className="text-slate-400 hover:text-rose-600 p-1"
                      >
                        <IconTrash className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border rounded-xl text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
                >
                  {loading
                    ? 'Saving...'
                    : editingPurchaseId
                    ? 'Update Purchase Invoice'
                    : 'Save Purchase & Increase Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

