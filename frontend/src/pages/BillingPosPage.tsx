import React, { useState, useEffect, useRef } from 'react';
import { apiRequest } from '../api/client';
import { Product, Invoice, PaymentMethod, Customer, Sale } from '../types';
import { IconSearch, IconTrash, IconPrinter } from '../components/Icons';
import { useLanguage } from '../context/LanguageContext';

interface CartItem {
  product: Product;
  quantity: number;
  unitPrice: number;
}

export const BillingPosPage: React.FC = () => {
  const { t } = useLanguage();
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [showQuickAddCustomer, setShowQuickAddCustomer] = useState(false);
  const [quickCustName, setQuickCustName] = useState('');
  const [quickCustPhone, setQuickCustPhone] = useState('');
  const [quickCustLimit, setQuickCustLimit] = useState<number>(0);
  const [savingQuickCust, setSavingQuickCust] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('');

  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discount, setDiscount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');

  // Split payment state
  const [splitCash, setSplitCash] = useState<number>(0);
  const [splitUpi, setSplitUpi] = useState<number>(0);
  const [splitCard, setSplitCard] = useState<number>(0);

  // Sales Return modal state
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [returnInvoiceNo, setReturnInvoiceNo] = useState('');
  const [saleForReturn, setSaleForReturn] = useState<Sale | null>(null);
  const [returnItems, setReturnItems] = useState<{ [productId: string]: { qty: number; reason: string } }>({});
  const [returnSuccessMsg, setReturnSuccessMsg] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadProducts();
    loadCustomers();
    searchInputRef.current?.focus();
  }, []);

  const loadProducts = async () => {
    try {
      const data = await apiRequest<Product[]>('/products?activeOnly=true');
      setProducts(data);
    } catch (err: any) {
      console.error(err);
    }
  };

  const loadCustomers = async () => {
    try {
      const data = await apiRequest<Customer[]>('/customers');
      setCustomers(data);
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleQuickAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickCustName.trim() || !quickCustPhone.trim()) {
      setError(t('Please enter customer name and phone number.', 'வாடிக்கையாளர் பெயர் மற்றும் போன் எண்ணை உள்ளிடவும்.'));
      return;
    }
    setSavingQuickCust(true);
    setError(null);
    try {
      const created = await apiRequest<Customer>('/customers', {
        method: 'POST',
        body: {
          customerName: quickCustName.trim(),
          phoneNumber: quickCustPhone.trim(),
          creditLimit: quickCustLimit || 0,
        },
      });
      await loadCustomers();
      setSelectedCustomerId(created.id);
      setQuickCustName('');
      setQuickCustPhone('');
      setQuickCustLimit(0);
      setShowQuickAddCustomer(false);
    } catch (err: any) {
      setError(err.message || t('Failed to add customer.', 'வாடிக்கையாளரை சேர்க்க முடியவில்லை.'));
    } finally {
      setSavingQuickCust(false);
    }
  };

  const categories = Array.from(new Set(products.map((p) => p.categoryName).filter(Boolean)));

  const filteredProducts = products.filter((p) => {
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.productName.toLowerCase().includes(q) ||
      (p.sku && p.sku.toLowerCase().includes(q)) ||
      (p.barcode && p.barcode.includes(q));
    const matchesCategory = !selectedCategory || p.categoryName === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const addToCart = (product: Product) => {
    setError(null);
    if (product.currentStock <= 0) {
      setError(`Cannot add '${product.productName}' - stock is zero!`);
      return;
    }

    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        if (existing.quantity + 1 > product.currentStock) {
          setError(`Cannot add more than available stock (${product.currentStock} ${product.salesUnitName})!`);
          return prev;
        }
        return prev.map((item) =>
          item.product.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [...prev, { product, quantity: 1, unitPrice: product.sellingPrice }];
    });
  };

  const updateQuantity = (productId: string, newQty: number) => {
    setError(null);
    const item = cart.find((i) => i.product.id === productId);
    if (!item) return;

    if (newQty <= 0) {
      removeFromCart(productId);
      return;
    }

    if (newQty > item.product.currentStock) {
      setError(`Cannot exceed available stock of ${item.product.currentStock} ${item.product.salesUnitName}!`);
      return;
    }

    setCart((prev) =>
      prev.map((i) => (i.product.id === productId ? { ...i, quantity: newQty } : i))
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const clearCart = () => {
    setCart([]);
    setDiscount(0);
    setError(null);
    setSplitCash(0);
    setSplitUpi(0);
    setSplitCard(0);
  };

  const subTotal = cart.reduce((acc, item) => acc + item.quantity * item.unitPrice, 0);
  const grandTotal = Math.max(0, subTotal - discount);

  const handleSelectPaymentMethod = (method: PaymentMethod) => {
    setPaymentMethod(method);
    if (method === 'Split') {
      setSplitCash(grandTotal);
      setSplitUpi(0);
      setSplitCard(0);
    }
  };

  const handleCompleteSale = async () => {
    if (cart.length === 0) {
      setError('Please add at least one item to complete the bill.');
      return;
    }

    const selectedCust = customers.find((c) => c.id === selectedCustomerId);

    if (paymentMethod === 'Credit') {
      if (!selectedCustomerId) {
        setError('A customer must be selected from the list for Credit (Udhaar) sales.');
        return;
      }
      if (selectedCust && selectedCust.creditLimit > 0) {
        if (selectedCust.outstandingBalance + grandTotal > selectedCust.creditLimit) {
          setError(
            `Credit limit of ₹${selectedCust.creditLimit.toFixed(2)} exceeded for ${
              selectedCust.customerName
            }. Current balance is ₹${selectedCust.outstandingBalance.toFixed(2)}.`
          );
          return;
        }
      }
    }

    if (paymentMethod === 'Split') {
      const splitSum = splitCash + splitUpi + splitCard;
      if (Math.abs(splitSum - grandTotal) > 0.05) {
        setError(
          `Split payment total (₹${splitSum.toFixed(2)}) must exactly match Grand Total (₹${grandTotal.toFixed(
            2
          )}). Difference: ₹${(grandTotal - splitSum).toFixed(2)}`
        );
        return;
      }
    }

    setLoading(true);
    setError(null);

    try {
      const splitPayments: { method: PaymentMethod; amount: number }[] = [];
      if (paymentMethod === 'Split') {
        if (splitCash > 0) splitPayments.push({ method: 'Cash', amount: splitCash });
        if (splitUpi > 0) splitPayments.push({ method: 'UPI', amount: splitUpi });
        if (splitCard > 0) splitPayments.push({ method: 'Card', amount: splitCard });
      }

      const payload = {
        discount,
        paymentMethod,
        customerId: selectedCustomerId || null,
        customerName: selectedCust ? selectedCust.customerName : null,
        customerPhone: selectedCust ? selectedCust.phoneNumber : null,
        items: cart.map((item) => ({
          productId: item.product.id,
          quantity: item.quantity,
          unitId: item.product.salesUnitId,
          unitPrice: item.unitPrice,
        })),
        splitPayments: paymentMethod === 'Split' ? splitPayments : undefined,
      };

      const sale = await apiRequest<{ id: string }>('/sales', {
        method: 'POST',
        body: payload,
      });

      // Fetch Printable Invoice
      const inv = await apiRequest<Invoice>(`/sales/${sale.id}/invoice`);
      setInvoice(inv);
      clearCart();
      loadProducts();
      loadCustomers();
    } catch (err: any) {
      setError(err.message || 'Sale failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleLookupReturnInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnInvoiceNo.trim()) return;
    setError(null);
    try {
      const sales = await apiRequest<Sale[]>('/sales');
      const found = sales.find(
        (s) => s.invoiceNumber.toLowerCase() === returnInvoiceNo.trim().toLowerCase()
      );
      if (!found) {
        setError(`Invoice '${returnInvoiceNo}' not found.`);
        return;
      }
      setSaleForReturn(found);
      const initialMap: { [productId: string]: { qty: number; reason: string } } = {};
      found.items.forEach((item) => {
        initialMap[item.productId] = { qty: 0, reason: 'Customer Return' };
      });
      setReturnItems(initialMap);
    } catch (err: any) {
      setError(err.message || 'Lookup failed.');
    }
  };

  const handleProcessReturn = async () => {
    if (!saleForReturn) return;
    const itemsToReturn = Object.entries(returnItems)
      .filter(([_, val]) => val.qty > 0)
      .map(([prodId, val]) => ({
        productId: prodId,
        quantity: val.qty,
        reason: val.reason,
      }));

    if (itemsToReturn.length === 0) {
      setError('Please select at least 1 item quantity to return.');
      return;
    }

    try {
      const res = await apiRequest<any>(`/sales/${saleForReturn.id}/return`, {
        method: 'POST',
        body: { items: itemsToReturn },
      });
      setReturnSuccessMsg(res.message);
      setSaleForReturn(null);
      setReturnInvoiceNo('');
      loadProducts();
      loadCustomers();
    } catch (err: any) {
      setError(err.message || 'Return failed.');
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Top Banner & Fast Search */}
      <div className="flex flex-col md:flex-row gap-4 items-center justify-between bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="relative w-full md:w-96">
          <IconSearch className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchInputRef}
            type="text"
            placeholder={t('Scan Barcode or type SKU / Name & press Enter...', 'பொருள் பெயர் / SKU / பார்கோடு ஸ்கேன் செய்து Enter தட்டவும்...')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                const q = search.trim().toLowerCase();
                if (!q) return;

                // 1. Check exact barcode match
                let match = products.find((p) => p.barcode && p.barcode.toLowerCase() === q);
                // 2. Check exact SKU match
                if (!match) {
                  match = products.find((p) => p.sku && p.sku.toLowerCase() === q);
                }
                // 3. Fallback to first filtered match
                if (!match && filteredProducts.length > 0) {
                  match = filteredProducts[0];
                }

                if (match) {
                  addToCart(match);
                  setSearch('');
                } else {
                  setError(`Product not found for SKU / Barcode: '${search}'`);
                }
              }
            }}
            className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-sm font-medium"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
          <button
            onClick={() => {
              setShowReturnModal(true);
              setSaleForReturn(null);
              setReturnInvoiceNo('');
              setReturnSuccessMsg(null);
            }}
            className="px-3.5 py-2 rounded-lg text-xs font-bold text-indigo-700 hover:bg-indigo-50 transition border border-indigo-200 flex items-center gap-1.5"
          >
            ↩ {t('Process Sales Return', 'பொருள் திரும்பப் பெற (Return)')}
          </button>
          <button
            onClick={clearCart}
            disabled={cart.length === 0}
            className="px-4 py-2 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 transition border border-rose-200 disabled:opacity-40"
          >
            {t('Clear Bill', 'பில் காலி செய்')}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-bold flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="text-xs uppercase font-extrabold text-rose-800">
            Dismiss
          </button>
        </div>
      )}

      {/* Main Grid: Catalog Left (60%), POS Cart Right (40%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Product Catalog */}
        <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-slate-800 text-sm">{t('Product Catalog', 'பொருட்கள் பட்டியல்')}</h3>
            <span className="text-xs text-slate-400 font-semibold">{filteredProducts.length} {t('items found', 'பொருட்கள்')}</span>
          </div>

          {/* Quick Category Filter Chips */}
          {categories.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-3 mb-2 scrollbar-thin">
              <button
                type="button"
                onClick={() => setSelectedCategory('')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition shrink-0 ${
                  !selectedCategory
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {t('All', 'அனைத்தும்')} ({products.length})
              </button>
              {categories.map((cat) => {
                const count = products.filter((p) => p.categoryName === cat).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(selectedCategory === cat ? '' : cat)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition shrink-0 ${
                      selectedCategory === cat
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {cat} ({count})
                  </button>
                );
              })}
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[620px] overflow-y-auto p-1">
            {filteredProducts.map((p) => {
              const outOfStock = p.currentStock <= 0;
              return (
                <div
                  key={p.id}
                  onClick={() => !outOfStock && addToCart(p)}
                  className={`p-3.5 rounded-xl border transition text-left flex flex-col justify-between cursor-pointer ${
                    outOfStock
                      ? 'border-slate-100 bg-slate-50 opacity-50 cursor-not-allowed'
                      : 'border-slate-200 hover:border-emerald-500 hover:shadow-md bg-white'
                  }`}
                >
                  <div>
                    <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider block mb-1 truncate">
                      {p.categoryName}
                    </span>
                    <h4 className="font-bold text-slate-800 text-xs leading-snug line-clamp-2">
                      {p.productName}
                    </h4>
                    {p.sku && <p className="text-[10px] text-slate-400 font-mono mt-0.5">{p.sku}</p>}
                  </div>

                  <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <span className="text-sm font-black text-slate-900">₹{p.sellingPrice.toFixed(2)}</span>
                      <span className="text-[10px] text-slate-400 block">/ {p.salesUnitName}</span>
                    </div>

                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                        outOfStock
                          ? 'bg-rose-100 text-rose-700'
                          : p.currentStock <= p.minimumStock
                          ? 'bg-amber-100 text-amber-700'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {outOfStock ? 'Out' : `${p.currentStock} ${p.salesUnitName}`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Bill / Cart */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col overflow-hidden">
          <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
            <h3 className="font-bold text-sm tracking-tight">{t('Active Bill', 'தற்போதைய பில்')}</h3>
            <span className="text-xs bg-slate-800 text-emerald-400 px-2 py-0.5 rounded font-mono font-bold">
              {cart.length} {t('Products', 'பொருட்கள்')}
            </span>
          </div>

          {/* Cart Items List */}
          <div className="p-4 divide-y divide-slate-100 max-h-[360px] overflow-y-auto">
            {cart.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs font-medium">
                {t('No items in bill. Click products from the left to start adding.', 'பில்லில் பொருள் இல்லை. இடது பக்கத்தில் உள்ள பொருட்களைத் தொடவும்.')}
              </div>
            ) : (
              cart.map((item) => (
                <div key={item.product.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-xs text-slate-800 truncate">{item.product.productName}</p>
                    <p className="text-[11px] text-slate-400">
                      ₹{item.unitPrice.toFixed(2)} × {item.quantity} {item.product.salesUnitName}
                    </p>
                  </div>

                  {/* Quantity Adjustment Controls */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => updateQuantity(item.product.id, item.quantity - 1)}
                      className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-sm flex items-center justify-center transition"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      value={item.quantity}
                      min="1"
                      max={item.product.currentStock}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => updateQuantity(item.product.id, parseFloat(e.target.value) || 0)}
                      className="w-12 h-7 text-center font-bold text-xs border border-slate-200 rounded-md focus:outline-none"
                    />
                    <button
                      onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                      className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-sm flex items-center justify-center transition"
                    >
                      +
                    </button>
                  </div>

                  <div className="text-right shrink-0 w-16">
                    <p className="font-black text-xs text-slate-900">
                      ₹{(item.quantity * item.unitPrice).toFixed(2)}
                    </p>
                  </div>

                  <button
                    onClick={() => removeFromCart(item.product.id)}
                    className="text-slate-400 hover:text-rose-500 p-1"
                  >
                    <IconTrash className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Pricing Summary & Payment */}
          <div className="p-4 bg-slate-50 border-t border-slate-200 space-y-3">
            <div className="flex justify-between text-xs text-slate-600 font-medium">
              <span>{t('Subtotal', 'கூட்டுத்தொகை')}</span>
              <span className="font-bold text-slate-800">₹{subTotal.toFixed(2)}</span>
            </div>

            <div className="flex items-center justify-between text-xs text-slate-600 font-medium">
              <span>{t('Discount (₹)', 'தள்ளுபடி (₹)')}</span>
              <input
                type="number"
                min="0"
                value={discount}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setDiscount(Math.max(0, parseFloat(e.target.value) || 0))}
                className="w-24 px-2 py-1 text-right text-xs font-bold border border-slate-300 rounded bg-white focus:outline-none"
              />
            </div>

            <div className="pt-2 border-t border-slate-200 flex justify-between items-baseline">
              <span className="text-sm font-bold text-slate-900 uppercase">{t('Grand Total', 'மொத்த பில்')}</span>
              <span className="text-2xl font-black text-emerald-600">₹{grandTotal.toFixed(2)}</span>
            </div>

            {/* Customer Selector */}
            <div className="pt-2">
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold uppercase text-slate-500">
                  {t('Customer', 'வாடிக்கையாளர்')}
                </label>
                <div className="flex items-center gap-2">
                  {selectedCustomerId && (
                    <button
                      type="button"
                      onClick={() => setSelectedCustomerId('')}
                      className="text-[10px] text-rose-600 font-bold hover:underline"
                    >
                      {t('Clear', 'நீக்கு')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowQuickAddCustomer((v) => !v)}
                    className="text-[11px] px-2 py-0.5 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold border border-indigo-200 transition"
                  >
                    {showQuickAddCustomer ? t('Cancel', 'ரத்து') : `+ ${t('New Customer', 'புதியவர்')}`}
                  </button>
                </div>
              </div>

              {showQuickAddCustomer ? (
                <form onSubmit={handleQuickAddCustomer} className="p-2.5 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      placeholder={t('Customer Name *', 'பெயர் *')}
                      value={quickCustName}
                      onChange={(e) => setQuickCustName(e.target.value)}
                      className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white font-medium"
                    />
                    <input
                      type="text"
                      required
                      placeholder={t('Phone Number *', 'போன் எண் *')}
                      value={quickCustPhone}
                      onChange={(e) => setQuickCustPhone(e.target.value)}
                      className="px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white font-mono"
                    />
                  </div>
                  <div className="flex items-end gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                        {t('Credit Limit (₹)', 'கடன் வரம்பு (₹)')}
                      </label>
                      <input
                        type="number"
                        min="0"
                        placeholder="0"
                        value={quickCustLimit === 0 ? '' : quickCustLimit}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => setQuickCustLimit(parseFloat(e.target.value) || 0)}
                        className="w-32 px-2.5 py-1.5 text-xs border border-slate-200 rounded-lg bg-white font-bold"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={savingQuickCust}
                      className="flex-1 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-lg transition disabled:opacity-50"
                    >
                      {savingQuickCust ? t('Saving...', 'சேமிக்கிறது...') : t('Save & Select', 'சேமித்து தேர்வு செய்')}
                    </button>
                  </div>
                </form>
              ) : (
                <select
                  value={selectedCustomerId}
                  onChange={(e) => setSelectedCustomerId(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg bg-white"
                >
                  <option value="">{t('Walk-in Customer', 'சில்லறை வாடிக்கையாளர் (Walk-in)')}</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.customerName} - {c.phoneNumber} {c.outstandingBalance > 0 ? `(Due: ₹${c.outstandingBalance.toFixed(2)})` : ''}
                    </option>
                  ))}
                </select>
              )}
              {(() => {
                const sel = customers.find((c) => c.id === selectedCustomerId);
                return sel ? (
                  <div className="flex items-center justify-between mt-1 text-[11px] px-2 py-1 bg-amber-50 border border-amber-200 rounded text-amber-900 font-bold">
                    <span>{t('Due:', 'பாக்கி:')} ₹{sel.outstandingBalance.toFixed(2)}</span>
                    <span>{t('Limit:', 'வரம்பு:')} ₹{sel.creditLimit.toFixed(2)}</span>
                  </div>
                ) : null;
              })()}
            </div>

            {/* Payment Method Selector */}
            <div className="pt-2">
              <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1.5">
                {t('Payment Method', 'செலுத்தும் முறை')}
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {(['Cash', 'UPI', 'Card', 'Credit', 'Split'] as PaymentMethod[]).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => handleSelectPaymentMethod(method)}
                    className={`py-2 px-1 rounded-lg text-[11px] font-bold transition border truncate text-center ${
                      paymentMethod === method
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {method === 'Credit'
                      ? t('Credit', 'கடன்')
                      : method === 'Split'
                      ? t('Split', 'பிரித்து')
                      : method === 'Cash'
                      ? t('Cash', 'ரொக்கம்')
                      : method}
                  </button>
                ))}
              </div>
            </div>

            {/* Split Tender Inputs */}
            {paymentMethod === 'Split' && (
              <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl space-y-2 text-xs">
                <span className="font-bold text-indigo-950 block">Split Payment Breakdown (பிரித்து செலுத்துதல்):</span>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 block">Cash (₹)</label>
                    <input
                      type="number"
                      value={splitCash}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => setSplitCash(parseFloat(e.target.value) || 0)}
                      className="w-full px-2 py-1 text-xs font-bold border rounded bg-white text-right"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 block">UPI (₹)</label>
                    <input
                      type="number"
                      value={splitUpi}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => setSplitUpi(parseFloat(e.target.value) || 0)}
                      className="w-full px-2 py-1 text-xs font-bold border rounded bg-white text-right"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-600 block">Card (₹)</label>
                    <input
                      type="number"
                      value={splitCard}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => setSplitCard(parseFloat(e.target.value) || 0)}
                      className="w-full px-2 py-1 text-xs font-bold border rounded bg-white text-right"
                    />
                  </div>
                </div>
                <div className="flex justify-between text-[11px] font-bold pt-1 border-t border-indigo-200">
                  <span>Paid: ₹{(splitCash + splitUpi + splitCard).toFixed(2)}</span>
                  <span
                    className={
                      Math.abs(splitCash + splitUpi + splitCard - grandTotal) < 0.05
                        ? 'text-emerald-700'
                        : 'text-rose-600'
                    }
                  >
                    {Math.abs(splitCash + splitUpi + splitCard - grandTotal) < 0.05
                      ? '✓ Fully Balanced'
                      : `Diff: ₹${(grandTotal - (splitCash + splitUpi + splitCard)).toFixed(2)}`}
                  </span>
                </div>
              </div>
            )}

            {paymentMethod === 'Credit' && (
              <div className="p-2.5 bg-amber-50 border border-amber-200 text-amber-900 rounded-lg text-xs font-medium">
                ℹ️ This bill will be recorded as <strong>Credit (கடன் / Udhaar)</strong> and added to the customer's outstanding khata balance.
              </div>
            )}

            {/* Complete Sale Button */}
            <button
              onClick={handleCompleteSale}
              disabled={loading || cart.length === 0}
              className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-black text-sm rounded-xl shadow-lg shadow-emerald-600/30 transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {loading ? t('Processing Sale...', 'பில் பதிவாகிறது...') : `${t('Complete Sale', 'பில் போடவும்')} • ₹${grandTotal.toFixed(2)}`}
            </button>
          </div>
        </div>
      </div>

      {/* Sales Return Modal */}
      {showReturnModal && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-base text-slate-900">Process Sales Return & Refund</h3>
                <p className="text-xs text-slate-500">Return items, restock inventory, and issue cash/credit refund</p>
              </div>
              <button onClick={() => setShowReturnModal(false)} className="text-slate-400 font-bold">
                ✕
              </button>
            </div>

            {returnSuccessMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg font-bold">
                ✓ {returnSuccessMsg}
              </div>
            )}

            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleLookupReturnInvoice} className="flex gap-2">
              <input
                type="text"
                placeholder="Enter Invoice # (e.g. INV-202611-0001)"
                value={returnInvoiceNo}
                onChange={(e) => setReturnInvoiceNo(e.target.value)}
                className="flex-1 px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold"
              >
                Find Bill
              </button>
            </form>

            {saleForReturn && (
              <div className="space-y-3 pt-2">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1">
                  <div className="flex justify-between font-bold text-slate-800">
                    <span>Invoice: {saleForReturn.invoiceNumber}</span>
                    <span>Date: {new Date(saleForReturn.saleDate).toLocaleDateString()}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Payment: {saleForReturn.paymentMethod}</span>
                    <span>Total: ₹{saleForReturn.grandTotal.toFixed(2)}</span>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs">
                  {saleForReturn.items.map((item) => {
                    const remaining = item.quantity - item.returnedQuantity;
                    return (
                      <div key={item.productId} className="p-3 space-y-2">
                        <div className="flex justify-between">
                          <span className="font-bold text-slate-800">{item.productName}</span>
                          <span className="text-slate-500">
                            Billed: {item.quantity} | Available to return: {remaining}
                          </span>
                        </div>
                        {remaining > 0 ? (
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="text-[10px] text-slate-500 block font-bold">Return Qty</label>
                              <input
                                type="number"
                                min="0"
                                max={remaining}
                                value={returnItems[item.productId]?.qty || 0}
                                onChange={(e) => {
                                  const val = Math.min(remaining, Math.max(0, parseFloat(e.target.value) || 0));
                                  setReturnItems((prev) => ({
                                    ...prev,
                                    [item.productId]: {
                                      qty: val,
                                      reason: prev[item.productId]?.reason || 'Customer Return',
                                    },
                                  }));
                                }}
                                className="w-full px-2 py-1 text-xs font-bold border rounded"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] text-slate-500 block font-bold">Reason</label>
                              <input
                                type="text"
                                placeholder="e.g. Expired / Damaged"
                                value={returnItems[item.productId]?.reason || 'Customer Return'}
                                onChange={(e) => {
                                  const r = e.target.value;
                                  setReturnItems((prev) => ({
                                    ...prev,
                                    [item.productId]: {
                                      qty: prev[item.productId]?.qty || 0,
                                      reason: r,
                                    },
                                  }));
                                }}
                                className="w-full px-2 py-1 text-xs border rounded"
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Fully returned</span>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowReturnModal(false)}
                    className="px-4 py-2 border rounded-xl text-xs font-bold text-slate-700"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={handleProcessReturn}
                    className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-xs"
                  >
                    Confirm Return & Restock
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Invoice Modal */}
      {invoice && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-black text-base text-slate-800">Bill Completed Successfully!</h3>
              <button
                onClick={() => setInvoice(null)}
                className="text-slate-400 hover:text-slate-600 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            {/* Receipt Preview */}
            <div id="printable-receipt" className="p-4 border border-dashed border-slate-300 rounded-xl font-mono text-xs text-slate-800 space-y-2 bg-slate-50/50">
              <div className="text-center space-y-0.5">
                <h2 className="font-bold text-sm text-slate-900 uppercase">{invoice.shopName}</h2>
                {invoice.shopAddress && <p className="text-[10px] text-slate-500">{invoice.shopAddress}</p>}
                <p className="text-[10px] text-slate-500">Ph: {invoice.shopPhone}</p>
                {invoice.gstNumber && <p className="text-[10px] text-slate-500">GSTIN: {invoice.gstNumber}</p>}
              </div>

              <div className="border-t border-b border-dashed border-slate-300 py-1.5 text-[10px] space-y-0.5">
                <div className="flex justify-between">
                  <span>Inv: {invoice.invoiceNumber}</span>
                  <span>{new Date(invoice.saleDate).toLocaleDateString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Cashier: {invoice.cashierName}</span>
                  <span>Pay: {invoice.paymentMethod}</span>
                </div>
              </div>

              <div className="divide-y divide-dashed divide-slate-200">
                {invoice.items.map((item, idx) => (
                  <div key={idx} className="py-1 flex justify-between text-[11px]">
                    <div className="truncate pr-2">
                      <p className="font-semibold truncate">{item.productName}</p>
                      <p className="text-[10px] text-slate-400">
                        {item.quantity} × ₹{item.unitPrice.toFixed(2)}
                      </p>
                    </div>
                    <span className="font-bold">₹{item.totalAmount.toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <div className="border-t border-dashed border-slate-300 pt-1.5 space-y-0.5 text-right text-xs">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>₹{invoice.subTotal.toFixed(2)}</span>
                </div>
                {invoice.discount > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>Discount:</span>
                    <span>-₹{invoice.discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-sm border-t pt-1">
                  <span>Total:</span>
                  <span>₹{invoice.grandTotal.toFixed(2)}</span>
                </div>
              </div>

              {invoice.invoiceFooter && (
                <div className="text-center pt-2 text-[10px] text-slate-500 border-t border-dashed border-slate-300">
                  {invoice.invoiceFooter}
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => window.print()}
                className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs flex items-center justify-center gap-2 shadow-sm transition"
              >
                <IconPrinter className="w-4 h-4" />
                Print Receipt
              </button>
              <button
                onClick={() => setInvoice(null)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

