import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { Product, Category, Unit } from '../types';
import { IconSearch, IconPlus } from '../components/Icons';
import { useLanguage } from '../context/LanguageContext';

export const ProductsPage: React.FC = () => {
  const { t } = useLanguage();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [showModal, setShowModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Bulk Import State
  const [showImportModal, setShowImportModal] = useState(false);
  const [importCsvText, setImportCsvText] = useState('');
  const [importLoading, setImportLoading] = useState(false);
  const [importResult, setImportResult] = useState<{ totalAdded: number; totalSkipped: number; messages: string[] } | null>(null);

  // Form State
  const [form, setForm] = useState({
    productName: '',
    categoryId: '',
    sku: '',
    barcode: '',
    purchasePrice: 0,
    sellingPrice: 0,
    purchaseUnitId: 2, // Packet
    salesUnitId: 2,    // Packet
    conversionQuantity: 1,
    openingStock: 0,
    minimumStock: 10,
  });

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [prods, cats, unts] = await Promise.all([
        apiRequest<Product[]>('/products?activeOnly=false'),
        apiRequest<Category[]>('/categories'),
        apiRequest<Unit[]>('/units'),
      ]);
      setProducts(prods);
      setCategories(cats);
      setUnits(unts);
      if (cats.length > 0 && !form.categoryId) {
        setForm((prev) => ({ ...prev, categoryId: cats[0].id }));
      }
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleOpenAdd = () => {
    setEditingProduct(null);
    setForm({
      productName: '',
      categoryId: categories[0]?.id || '',
      sku: '',
      barcode: '',
      purchasePrice: 0,
      sellingPrice: 0,
      purchaseUnitId: units[0]?.id || 1,
      salesUnitId: units[0]?.id || 1,
      conversionQuantity: 1,
      openingStock: 0,
      minimumStock: 10,
    });
    setError(null);
    setShowModal(true);
  };

  const handleOpenEdit = (product: Product) => {
    setEditingProduct(product);
    const initialCost =
      product.purchaseUnitId !== product.salesUnitId && product.conversionQuantity > 0
        ? parseFloat((product.purchasePrice * product.conversionQuantity).toFixed(2))
        : product.purchasePrice;

    setForm({
      productName: product.productName,
      categoryId: product.categoryId,
      sku: product.sku || '',
      barcode: product.barcode || '',
      purchasePrice: initialCost,
      sellingPrice: product.sellingPrice,
      purchaseUnitId: product.purchaseUnitId,
      salesUnitId: product.salesUnitId,
      conversionQuantity: product.conversionQuantity,
      openingStock: product.currentStock,
      minimumStock: product.minimumStock,
    });
    setError(null);
    setShowModal(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (editingProduct) {
        await apiRequest(`/products/${editingProduct.id}`, {
          method: 'PUT',
          body: {
            productName: form.productName,
            categoryId: form.categoryId,
            sku: form.sku || null,
            barcode: form.barcode || null,
            purchasePrice: form.purchasePrice,
            sellingPrice: form.sellingPrice,
            purchaseUnitId: form.purchaseUnitId,
            salesUnitId: form.salesUnitId,
            conversionQuantity: form.conversionQuantity,
            minimumStock: form.minimumStock,
          },
        });
      } else {
        await apiRequest('/products', {
          method: 'POST',
          body: {
            ...form,
            sku: form.sku || null,
            barcode: form.barcode || null,
          },
        });
      }
      setShowModal(false);
      loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to save product.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleStatus = async (id: string) => {
    try {
      await apiRequest(`/products/${id}/status`, { method: 'PATCH' });
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handleDownloadSampleTemplate = () => {
    const sampleContent =
`ProductName,CategoryName,SKU,Barcode,CostPrice,SellingPrice,OpeningStock,UnitCode
Aachi Chicken Masala 50g,Spices,MAS-AAC-CHK50,8901234001,10.00,14.00,50,pkt
Sakthi Turmeric Powder 100g,Spices,MAS-SAK-TUR100,8901234002,18.00,24.00,40,pkt
Everest Garam Masala 100g,Spices,MAS-EVE-GAR100,8901234003,32.00,40.00,30,pkt
Toor Dal 1kg,Groceries,DAL-TOOR-1KG,,85.00,105.00,100,kg
Moong Dal 1kg,Groceries,DAL-MOONG-1KG,,95.00,118.00,60,kg
Ponni Boiled Rice 25kg,Groceries,RIC-PON-25KG,,1100.00,1350.00,20,bag
Tata Salt 1kg,Groceries,TAT-SALT-1KG,8901234007,22.00,28.00,100,pkt
Gold Winner Sunflower Oil 1L,Oils,OIL-GW-1L,8901234008,125.00,142.00,80,l
Lifebuoy Total Soap 125g,Personal Care,SOAP-LB-125G,8901234009,30.00,38.00,120,pc
Britannia Marie Gold 250g,Snacks,BIS-BRIT-MG250,8901234010,28.00,35.00,75,pkt`;

    const blob = new Blob([sampleContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', 'ShopSmart_Sample_Supermarket_500_Products.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setImportCsvText(text);
    };
    reader.readAsText(file);
  };

  const parseCsvAndUpload = async () => {
    if (!importCsvText.trim()) return;
    setImportLoading(true);
    setImportResult(null);
    try {
      const lines = importCsvText.trim().split(/\r?\n/);
      if (lines.length < 2) {
        alert('CSV must contain a header row and at least one product row.');
        return;
      }
      const dataRows = lines.slice(1);
      const productsToUpload = dataRows
        .map((line) => {
          const parts = line.split(',').map((p) => p.trim());
          if (!parts[0]) return null;
          return {
            productName: parts[0] || '',
            categoryName: parts[1] || 'General',
            sku: parts[2] || undefined,
            barcode: parts[3] || undefined,
            purchasePrice: parseFloat(parts[4]) || 0,
            sellingPrice: parseFloat(parts[5]) || 0,
            openingStock: parseFloat(parts[6]) || 0,
            unitCode: parts[7] || 'pkt',
          };
        })
        .filter(Boolean);

      const res = await apiRequest<{ totalAdded: number; totalSkipped: number; messages: string[] }>('/products/bulk', {
        method: 'POST',
        body: { products: productsToUpload },
      });

      setImportResult(res);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Bulk upload failed');
    } finally {
      setImportLoading(false);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      await apiRequest('/categories', {
        method: 'POST',
        body: { categoryName: newCategoryName },
      });
      setNewCategoryName('');
      setShowCategoryModal(false);
      loadData();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const filtered = products.filter((p) => {
    const s = search.toLowerCase();
    const matchesSearch =
      p.productName.toLowerCase().includes(s) ||
      (p.sku && p.sku.toLowerCase().includes(s)) ||
      (p.barcode && p.barcode.toLowerCase().includes(s));
    const matchesCat = selectedCategory ? p.categoryId === selectedCategory : true;
    return matchesSearch && matchesCat;
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Action Header */}
      <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          <div className="relative w-full sm:w-72">
            <IconSearch className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder={t('Search product or SKU...', 'பொருள் அல்லது SKU தேடவும்...')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-3 py-2 text-xs font-medium border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="text-xs font-semibold py-2 px-3 border border-slate-200 rounded-lg bg-white"
          >
            <option value="">{t('All Categories', 'அனைத்து வகைகள்')}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.categoryName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <button
            onClick={() => {
              setShowImportModal(true);
              setImportResult(null);
            }}
            className="flex items-center gap-1.5 px-3 py-2 border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-lg text-xs font-bold transition shadow-2xs"
          >
            📥 {t('Import Excel / CSV', 'Excel / CSV பதிவேற்று')}
          </button>
          <button
            onClick={() => setShowCategoryModal(true)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
          >
            + {t('Add Category', 'புதிய வகை')}
          </button>
          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold shadow-xs transition"
          >
            <IconPlus className="w-4 h-4" />
            {t('Add Product', 'பொருள் சேர்க்க')}
          </button>
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="px-4 py-3">{t('Product Name', 'பொருளின் பெயர்')}</th>
                <th className="px-4 py-3">{t('Category', 'வகை')}</th>
                <th className="px-4 py-3">SKU / Barcode</th>
                <th className="px-4 py-3 text-right">{t('Cost Price', 'அடக்க விலை')}</th>
                <th className="px-4 py-3 text-right">{t('Selling Price', 'விற்பனை விலை')}</th>
                <th className="px-4 py-3 text-right">{t('Available Stock', 'கையிருப்பு')}</th>
                <th className="px-4 py-3 text-center">{t('Unit / Conversion', 'அலகு (Unit)')}</th>
                <th className="px-4 py-3 text-center">{t('Status', 'நிலை')}</th>
                <th className="px-4 py-3 text-right">{t('Actions', 'செயல்')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-6 text-center text-slate-400">
                    No products found. Click "Add Product" to create one.
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-3 font-bold text-slate-800">{p.productName}</td>
                    <td className="px-4 py-3 text-slate-500">{p.categoryName}</td>
                    <td className="px-4 py-3 font-mono">
                      <div className="font-bold text-slate-800">{p.sku || '-'}</div>
                      {p.barcode && <div className="text-[10px] text-slate-400">Barcode: {p.barcode}</div>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="text-slate-700 font-semibold">₹{p.purchasePrice.toFixed(2)}</div>
                      {p.purchaseUnitId !== p.salesUnitId && p.conversionQuantity > 0 && (
                        <div className="text-[10px] text-slate-400">
                          (₹{(p.purchasePrice * p.conversionQuantity).toFixed(2)} / {p.purchaseUnitName})
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-900">
                      ₹{p.sellingPrice.toFixed(2)}
                      {p.purchaseUnitId !== p.salesUnitId && (
                        <div className="text-[10px] text-slate-400 font-normal">per {p.salesUnitName}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span
                        className={`font-bold px-2 py-0.5 rounded text-[11px] ${
                          p.currentStock <= 0
                            ? 'bg-rose-100 text-rose-700'
                            : p.currentStock <= p.minimumStock
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-emerald-50 text-emerald-700'
                        }`}
                      >
                        {p.currentStock} {p.salesUnitName}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center text-slate-500">
                      {p.purchaseUnitId !== p.salesUnitId ? (
                        <span className="text-[10px] font-bold bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded">
                          1 {p.purchaseUnitName} = {p.conversionQuantity} {p.salesUnitName}
                        </span>
                      ) : (
                        p.salesUnitName
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        onClick={() => handleToggleStatus(p.id)}
                        title="Click to toggle selling status"
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer transition ${
                          p.isActive
                            ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-800'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                        }`}
                      >
                        {p.isActive ? '● Available for Sale' : '○ Inactive / Hidden'}
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => handleOpenEdit(p)}
                        className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs transition"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Product Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-base text-slate-900">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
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

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={form.productName}
                    onChange={(e) => setForm({ ...form, productName: e.target.value })}
                    placeholder="e.g. Chicken Masala 50g"
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Category *</label>
                  <select
                    value={form.categoryId}
                    onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.categoryName}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">SKU / Item Code</label>
                  <input
                    type="text"
                    value={form.sku}
                    onChange={(e) => setForm({ ...form, sku: e.target.value })}
                    placeholder="e.g. MAS-CHICK-50"
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Barcode / EAN</label>
                  <input
                    type="text"
                    value={form.barcode}
                    onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                    placeholder="e.g. 8901234001 or scan with barcode gun"
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg font-mono"
                  />
                </div>

                {/* Unit Configuration First so pricing knows the units */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Purchase Unit (வாங்கும் முறை) *</label>
                  <select
                    value={form.purchaseUnitId}
                    onChange={(e) => setForm({ ...form, purchaseUnitId: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg bg-white"
                  >
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.unitName} ({u.shortCode})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Sales Unit (விற்பனை முறை) *</label>
                  <select
                    value={form.salesUnitId}
                    onChange={(e) => setForm({ ...form, salesUnitId: parseInt(e.target.value) })}
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg bg-white"
                  >
                    {units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.unitName} ({u.shortCode})
                      </option>
                    ))}
                  </select>
                </div>

                {form.purchaseUnitId !== form.salesUnitId && (
                  <div className="sm:col-span-2 p-3 bg-indigo-50 border border-indigo-100 rounded-xl space-y-1">
                    <label className="block text-xs font-bold text-indigo-900">
                      Conversion Ratio: 1 {units.find((u) => u.id === form.purchaseUnitId)?.unitName} = எத்தனை {units.find((u) => u.id === form.salesUnitId)?.unitName}?
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.0001"
                      required
                      value={form.conversionQuantity}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => setForm({ ...form, conversionQuantity: parseFloat(e.target.value) || 1 })}
                      className="w-full px-3 py-2 text-xs font-bold border border-indigo-200 rounded-lg bg-white"
                    />
                    <p className="text-[11px] text-indigo-700">
                      உதாரணம்: 1 Bag = 25 Kg. நீங்கள் 10 Bag வாங்கினால், Stock-ல் 250 Kg தானாக ஏறும்!
                    </p>
                  </div>
                )}

                {/* Pricing Fields */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Cost Price (₹) {form.purchaseUnitId !== form.salesUnitId ? `per ${units.find((u) => u.id === form.purchaseUnitId)?.unitName}` : ''} *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.purchasePrice === 0 ? '' : form.purchasePrice}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setForm({ ...form, purchasePrice: parseFloat(e.target.value) || 0 })}
                    placeholder="e.g. 1250"
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20"
                  />
                  {form.purchaseUnitId !== form.salesUnitId && form.conversionQuantity > 0 && form.purchasePrice > 0 && (
                    <p className="text-[11px] text-indigo-600 font-medium mt-1">
                      ↳ Unit Cost: ₹{(form.purchasePrice / form.conversionQuantity).toFixed(2)} per {units.find((u) => u.id === form.salesUnitId)?.unitName}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Selling Price (₹) {form.purchaseUnitId !== form.salesUnitId ? `per ${units.find((u) => u.id === form.salesUnitId)?.unitName}` : ''} *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={form.sellingPrice === 0 ? '' : form.sellingPrice}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setForm({ ...form, sellingPrice: parseFloat(e.target.value) || 0 })}
                    placeholder="e.g. 60.00"
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>

                {/* Live Profit Margin Calculator Indicator */}
                {(() => {
                  const isMulti = form.purchaseUnitId !== form.salesUnitId && form.conversionQuantity > 0;
                  const effectiveCost = isMulti ? form.purchasePrice / form.conversionQuantity : form.purchasePrice;
                  const profit = form.sellingPrice - effectiveCost;
                  const markup = effectiveCost > 0 ? (profit / effectiveCost) * 100 : 0;
                  const salesUnitName = units.find((u) => u.id === form.salesUnitId)?.unitName || 'unit';

                  return (
                    <div className="sm:col-span-2 flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs">
                      <div>
                        <span className="font-bold text-slate-700">Calculated Gross Margin:</span>
                        {isMulti && form.purchasePrice > 0 && (
                          <div className="text-[10px] text-slate-500">
                            Cost ₹{effectiveCost.toFixed(2)} / {salesUnitName} vs Sale ₹{form.sellingPrice.toFixed(2)} / {salesUnitName}
                          </div>
                        )}
                      </div>
                      {form.sellingPrice > 0 ? (
                        <div className="flex items-center gap-2">
                          <span className={`font-bold ${profit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                            Profit: ₹{profit.toFixed(2)} / {salesUnitName}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                              markup >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {markup.toFixed(1)}% Markup
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-400">Enter cost & selling price</span>
                      )}
                    </div>
                  );
                })()}

                {!editingProduct && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Opening Stock (in {units.find((u) => u.id === form.salesUnitId)?.unitName || 'Sales Unit'})
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={form.openingStock === 0 ? '' : form.openingStock}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => setForm({ ...form, openingStock: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20"
                    />
                    {form.purchaseUnitId !== form.salesUnitId && (
                      <p className="text-[10px] text-slate-500 mt-1">
                        விற்பனை செய்யும் யூனிட்டில் உள்ள ஸ்டாக் (எ.கா: 50 {units.find((u) => u.id === form.salesUnitId)?.shortCode})
                      </p>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Minimum Stock (Alert)</label>
                  <input
                    type="number"
                    min="0"
                    value={form.minimumStock}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setForm({ ...form, minimumStock: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500/20"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
                >
                  {loading ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Category Modal */}
      {showCategoryModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <h3 className="font-bold text-base text-slate-900">Add New Category</h3>
            <form onSubmit={handleCreateCategory} className="space-y-4">
              <input
                type="text"
                required
                placeholder="Category Name (e.g. Snacks, Dairy)"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCategoryModal(false)}
                  className="px-3 py-2 border rounded-lg text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-bold"
                >
                  Add
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Bulk CSV / Excel Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900">Import Products via CSV / Excel</h3>
                <p className="text-xs text-slate-500">Upload 500+ items at once with names, prices, and stock</p>
              </div>
              <button onClick={() => setShowImportModal(false)} className="text-slate-400 hover:text-slate-600 font-bold">
                ✕
              </button>
            </div>

            {/* Template Download Banner */}
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-3">
              <div>
                <h4 className="text-xs font-bold text-emerald-900">Need a Sample Format?</h4>
                <p className="text-[11px] text-emerald-700">Download our pre-formatted 10-product template to fill your store inventory.</p>
              </div>
              <button
                type="button"
                onClick={handleDownloadSampleTemplate}
                className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold shrink-0 transition"
              >
                Download CSV Template
              </button>
            </div>

            {importResult && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1 text-xs">
                <div className="font-bold text-emerald-700">
                  Import Summary: {importResult.totalAdded} Added | {importResult.totalSkipped} Skipped
                </div>
                <div className="max-h-24 overflow-y-auto text-[11px] text-slate-600 space-y-0.5">
                  {importResult.messages.map((m, i) => (
                    <div key={i}>{m}</div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Upload CSV File</label>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileUpload}
                  className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Or Paste CSV Data Directly:</label>
                <textarea
                  rows={6}
                  value={importCsvText}
                  onChange={(e) => setImportCsvText(e.target.value)}
                  placeholder={`ProductName,CategoryName,SKU,Barcode,CostPrice,SellingPrice,OpeningStock,UnitCode\nAachi Chicken Masala 50g,Spices,MAS-AAC-CHK50,8901234001,10,14,50,pkt`}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2 border rounded-xl text-xs font-bold text-slate-700"
              >
                Close
              </button>
              <button
                type="button"
                disabled={importLoading || !importCsvText.trim()}
                onClick={parseCsvAndUpload}
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition disabled:opacity-40"
              >
                {importLoading ? 'Importing Products...' : 'Start Import'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

