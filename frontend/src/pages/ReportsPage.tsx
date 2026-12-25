import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { ProfitReport, Shop } from '../types';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { BillDetailsModal } from '../components/BillDetailsModal';

export const ReportsPage: React.FC = () => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const isSuperAdmin = user?.role === 'SuperAdmin';

  const [activeTab, setActiveTab] = useState<'profit' | 'sales' | 'purchases' | 'stock' | 'productSales'>('profit');
  const [dateRange, setDateRange] = useState<'today' | 'week' | 'month' | 'custom'>('month');
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    return d.toISOString().split('T')[0];
  });
  const [toDate, setToDate] = useState(() => new Date().toISOString().split('T')[0]);

  // Super Admin Shop Selection State
  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedShopId, setSelectedShopId] = useState<string>(''); // empty string = All Shops

  // Report Data States
  const [profitData, setProfitData] = useState<ProfitReport | null>(null);
  const [salesData, setSalesData] = useState<any[]>([]);
  const [purchaseData, setPurchaseData] = useState<any[]>([]);
  const [stockData, setStockData] = useState<any[]>([]);
  const [productSalesData, setProductSalesData] = useState<any[]>([]);
  const [selectedBillId, setSelectedBillId] = useState<string | null>(null);

  useEffect(() => {
    if (isSuperAdmin) {
      loadShops();
    }
  }, [isSuperAdmin]);

  const loadShops = async () => {
    try {
      const data = await apiRequest<Shop[]>('/shops');
      setShops(data);
    } catch (err: any) {
      console.error(err);
    }
  };

  useEffect(() => {
    handleDateRangePreset(dateRange);
  }, [dateRange]);

  useEffect(() => {
    loadReport();
  }, [activeTab, fromDate, toDate, selectedShopId]);

  const handleDateRangePreset = (preset: 'today' | 'week' | 'month' | 'custom') => {
    const now = new Date();
    const to = now.toISOString().split('T')[0];
    let from = to;

    if (preset === 'today') {
      from = to;
    } else if (preset === 'week') {
      const d = new Date();
      d.setDate(d.getDate() - 7);
      from = d.toISOString().split('T')[0];
    } else if (preset === 'month') {
      const d = new Date();
      d.setMonth(d.getMonth() - 1);
      from = d.toISOString().split('T')[0];
    }

    if (preset !== 'custom') {
      setFromDate(from);
      setToDate(to);
    }
  };

  const loadReport = async () => {
    const shopParam = selectedShopId ? `&shopId=${selectedShopId}` : '';
    try {
      if (activeTab === 'profit') {
        const [data, sales] = await Promise.all([
          apiRequest<ProfitReport>(`/reports/profit?fromDate=${fromDate}T00:00:00Z&toDate=${toDate}T23:59:59Z${shopParam}`),
          apiRequest<any[]>(`/reports/sales?fromDate=${fromDate}T00:00:00Z&toDate=${toDate}T23:59:59Z${shopParam}`),
        ]);
        setProfitData(data);
        setSalesData(sales);
      } else if (activeTab === 'sales') {
        const data = await apiRequest<any[]>(`/reports/sales?fromDate=${fromDate}T00:00:00Z&toDate=${toDate}T23:59:59Z${shopParam}`);
        setSalesData(data);
      } else if (activeTab === 'purchases') {
        const data = await apiRequest<any[]>(`/reports/purchases?fromDate=${fromDate}T00:00:00Z&toDate=${toDate}T23:59:59Z${shopParam}`);
        setPurchaseData(data);
      } else if (activeTab === 'stock') {
        const shopParamSolo = selectedShopId ? `?shopId=${selectedShopId}` : '';
        const data = await apiRequest<any[]>(`/reports/stock${shopParamSolo}`);
        setStockData(data);
      } else if (activeTab === 'productSales') {
        const data = await apiRequest<any[]>(`/reports/product-sales?fromDate=${fromDate}T00:00:00Z&toDate=${toDate}T23:59:59Z${shopParam}`);
        setProductSalesData(data);
      }
    } catch (err: any) {
      console.error(err);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Top Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          {/* Super Admin Shop Filter */}
          {isSuperAdmin && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-slate-700">Filter Shop:</span>
              <select
                value={selectedShopId}
                onChange={(e) => setSelectedShopId(e.target.value)}
                className="text-xs font-bold py-1.5 px-3 border border-indigo-200 rounded-lg bg-indigo-50/50 text-indigo-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="">🏬 All Shops (Platform Total)</option>
                {shops.map((s) => (
                  <option key={s.id} value={s.id}>
                    🏪 {s.shopName}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Preset Tabs */}
          <div className="flex flex-wrap gap-1 bg-slate-100 p-1 rounded-xl">
            {(['today', 'week', 'month', 'custom'] as const).map((r) => (
              <button
                key={r}
                onClick={() => setDateRange(r)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold capitalize transition ${
                  dateRange === r ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {r === 'today'
                  ? t('Today', 'இன்று')
                  : r === 'week'
                  ? t('Past 7 Days', '7 நாட்கள்')
                  : r === 'month'
                  ? t('Past 30 Days', '30 நாட்கள்')
                  : t('Custom', 'தேதி தேர்வு')}
              </button>
            ))}
          </div>
        </div>

        {/* Date Inputs */}
        <div className="flex items-center gap-2 text-xs">
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setDateRange('custom');
              setFromDate(e.target.value);
            }}
            className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-medium"
          />
          <span className="text-slate-400">to</span>
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setDateRange('custom');
              setToDate(e.target.value);
            }}
            className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-medium"
          />
        </div>
      </div>

      {/* Sub Tabs */}
      <div className="flex border-b border-slate-200 space-x-6 text-xs font-bold overflow-x-auto">
        {[
          { id: 'profit', label: t('📊 Gross Profit & Margin', '📊 லாபம் & மார்ஜின்') },
          { id: 'sales', label: t('💰 Sales Register', '💰 விற்பனைப் பட்டியல்') },
          { id: 'productSales', label: t('🏆 Product-Wise Sales', '🏆 பொருள் வாரியான விற்பனை') },
          { id: 'purchases', label: t('📥 Purchase Report', '📥 கொள்முதல் அறிக்கை') },
          { id: 'stock', label: t('🏷️ Inventory Valuation', '🏷️ சரக்கு மதிப்பு') },
        ].map((tabItem) => (
          <button
            key={tabItem.id}
            onClick={() => setActiveTab(tabItem.id as any)}
            className={`pb-3 border-b-2 whitespace-nowrap transition ${
              activeTab === tabItem.id
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            {tabItem.label}
          </button>
        ))}
      </div>

      {/* 1. Profit & Loss Report */}
      {activeTab === 'profit' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('Total Sales Revenue', 'மொத்த விற்பனை')}</span>
              <h3 className="text-2xl font-black text-slate-900 mt-2">
                ₹{profitData ? profitData.totalRevenue.toFixed(2) : '0.00'}
              </h3>
              <p className="text-[11px] text-slate-400 mt-1">{t('Gross sales completed in period', 'தேர்ந்தெடுத்த காலத்தின் விற்பனை')}</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('Cost of Goods Sold (COGS)', 'சரக்கு அடக்க விலை')}</span>
              <h3 className="text-2xl font-black text-rose-600 mt-2">
                ₹{profitData ? profitData.costOfGoodsSold.toFixed(2) : '0.00'}
              </h3>
              <p className="text-[11px] text-slate-400 mt-1">{t('Historical cost basis of sold units', 'விற்ற பொருட்களின் அசல் விலை')}</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('Estimated Gross Profit', 'நிகர லாபம் (Est.)')}</span>
              <h3 className="text-2xl font-black text-emerald-600 mt-2">
                ₹{profitData ? profitData.estimatedGrossProfit.toFixed(2) : '0.00'}
              </h3>
              <p className="text-[11px] text-slate-400 mt-1">{t('Revenue minus COGS', 'விற்பனை கழித்தல் அடக்க விலை')}</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">{t('Gross Margin %', 'லாப சதவீதம் %')}</span>
              <h3 className="text-2xl font-black text-indigo-600 mt-2">
                {profitData ? profitData.profitMarginPercentage.toFixed(2) : '0.00'}%
              </h3>
              <p className="text-[11px] text-slate-400 mt-1">{t('Net profit efficiency ratio', 'லாப விகிதம்')}</p>
            </div>
          </div>

          {/* Visual Charts Row */}
          {(() => {
            const completedSales = salesData.filter((s) => s.status === 'Completed');

            // Group by date for Bar Chart
            const dailyMap = new Map<string, { label: string; sales: number; profit: number }>();
            completedSales.forEach((s) => {
              const d = new Date(s.saleDate);
              const key = d.toISOString().split('T')[0];
              const label = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
              const prev = dailyMap.get(key) || { label, sales: 0, profit: 0 };
              const saleAmt = s.grandTotal || 0;
              const costAmt = s.totalCost || 0;
              prev.sales += saleAmt;
              prev.profit += saleAmt - costAmt;
              dailyMap.set(key, prev);
            });
            const dailySeries = Array.from(dailyMap.entries())
              .sort((a, b) => a[0].localeCompare(b[0]))
              .slice(-10)
              .map(([, v]) => v);
            const maxBar = Math.max(1, ...dailySeries.map((d) => Math.max(d.sales, d.profit)));

            // Payment Method Breakdown
            const payTotals: Record<string, number> = { Cash: 0, UPI: 0, Card: 0, Split: 0, Credit: 0 };
            completedSales.forEach((s) => {
              const m = s.paymentMethod || 'Cash';
              payTotals[m] = (payTotals[m] || 0) + (s.grandTotal || 0);
            });
            const totalPay = Object.values(payTotals).reduce((a, b) => a + b, 0);

            const payStyles: Record<string, { label: string; bar: string }> = {
              Cash: { label: t('Cash (ரொக்கம்)', 'ரொக்கம் (Cash)'), bar: 'bg-emerald-500' },
              UPI: { label: t('UPI / GPay', 'UPI / GPay'), bar: 'bg-indigo-500' },
              Card: { label: t('Card (கார்டு)', 'கார்டு (Card)'), bar: 'bg-sky-500' },
              Split: { label: t('Split (பிரித்து)', 'பிரித்து (Split)'), bar: 'bg-violet-500' },
              Credit: { label: t('Credit (கடன்)', 'கடன் (Udhaar)'), bar: 'bg-amber-500' },
            };

            return (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Chart 1: Daily Sales vs Profit */}
                <div className="lg:col-span-7 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-bold text-slate-800 text-sm">
                        {t('Daily Sales vs Profit Trend', 'தினசரி விற்பனை vs லாபம்')}
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        {t('Visual comparison of revenue and gross profit', 'நாள்தோறும் விற்பனை மற்றும் லாப ஒப்பீடு')}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-bold">
                      <span className="flex items-center gap-1.5 text-slate-600">
                        <span className="w-2.5 h-2.5 rounded-xs bg-indigo-500 inline-block"></span>
                        {t('Sales', 'விற்பனை')}
                      </span>
                      <span className="flex items-center gap-1.5 text-slate-600">
                        <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block"></span>
                        {t('Profit', 'லாபம்')}
                      </span>
                    </div>
                  </div>

                  {dailySeries.length === 0 ? (
                    <div className="h-44 flex items-center justify-center text-xs text-slate-400">
                      {t('No completed sales in this period to chart.', 'இந்தக் காலத்தில் விற்பனை இல்லை.')}
                    </div>
                  ) : (
                    <div className="h-48 flex items-end justify-around gap-2 pt-6 pb-2 border-b border-slate-100">
                      {dailySeries.map((d, i) => {
                        const salesPct = Math.max(4, Math.round((d.sales / maxBar) * 100));
                        const profitPct = Math.max(d.profit > 0 ? 4 : 0, Math.round((Math.max(0, d.profit) / maxBar) * 100));
                        return (
                          <div key={i} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end min-w-[36px]">
                            <div className="flex items-end gap-1 h-full w-full justify-center">
                              <div
                                title={`${t('Sales', 'விற்பனை')}: ₹${d.sales.toFixed(0)}`}
                                style={{ height: `${salesPct}%` }}
                                className="w-3.5 sm:w-4 bg-indigo-500 hover:bg-indigo-600 rounded-t-md transition-all"
                              />
                              <div
                                title={`${t('Profit', 'லாபம்')}: ₹${d.profit.toFixed(0)}`}
                                style={{ height: `${profitPct}%` }}
                                className="w-3.5 sm:w-4 bg-emerald-500 hover:bg-emerald-600 rounded-t-md transition-all"
                              />
                            </div>
                            <span className="text-[10px] font-semibold text-slate-500 truncate max-w-full">
                              {d.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Chart 2: Payment Method Collection Breakdown */}
                <div className="lg:col-span-5 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
                  <div>
                    <h4 className="font-bold text-slate-800 text-sm">
                      {t('Payment Collection Breakdown', 'பணம் வந்த வழி (Cash / UPI / கடன்)')}
                    </h4>
                    <p className="text-[11px] text-slate-400">
                      {t('Helps tally your cash drawer and GPay at closing', 'கடை மூடும்போது கல்லா & GPay சரிபார்க்க')}
                    </p>
                  </div>

                  {totalPay <= 0 ? (
                    <div className="h-44 flex items-center justify-center text-xs text-slate-400">
                      {t('No collections recorded in this period.', 'பணம் வசூல் தகவல் இல்லை.')}
                    </div>
                  ) : (
                    <div className="space-y-3 pt-1">
                      {Object.entries(payTotals).map(([method, amt]) => {
                        const pct = totalPay > 0 ? (amt / totalPay) * 100 : 0;
                        const style = payStyles[method] || { label: method, bar: 'bg-slate-400' };
                        return (
                          <div key={method} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="font-bold text-slate-700">{style.label}</span>
                              <span className="font-black text-slate-900">
                                ₹{amt.toFixed(2)} <span className="text-[10px] text-slate-400 font-semibold">({pct.toFixed(0)}%)</span>
                              </span>
                            </div>
                            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                style={{ width: `${pct}%` }}
                                className={`h-full ${style.bar} rounded-full transition-all`}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* 2. Sales Register */}
      {activeTab === 'sales' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b">
                <tr>
                  <th className="px-4 py-3">{t('Invoice #', 'பில் எண்')}</th>
                  {isSuperAdmin && !selectedShopId && <th className="px-4 py-3">{t('Shop', 'கடை')}</th>}
                  <th className="px-4 py-3">{t('Date & Time', 'தேதி & நேரம்')}</th>
                  <th className="px-4 py-3">{t('Customer', 'வாடிக்கையாளர்')}</th>
                  <th className="px-4 py-3 text-center">{t('Items', 'பொருட்கள்')}</th>
                  <th className="px-4 py-3 text-right">{t('Grand Total', 'மொத்த பில்')}</th>
                  <th className="px-4 py-3 text-right">{t('Paid / Due', 'செலுத்தியது / பாக்கி')}</th>
                  <th className="px-4 py-3 text-center">{t('Payment', 'முறை')}</th>
                  <th className="px-4 py-3 text-right">{t('Details', 'விபரம்')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {salesData.length === 0 ? (
                  <tr>
                    <td colSpan={isSuperAdmin && !selectedShopId ? 9 : 8} className="p-8 text-center text-slate-400">
                      {t('No sales recorded in selected date range.', 'தேர்ந்தெடுத்த தேதியில் பில் இல்லை.')}
                    </td>
                  </tr>
                ) : (
                  salesData.map((s) => (
                    <tr
                      key={s.saleId}
                      onClick={() => setSelectedBillId(s.saleId)}
                      className="hover:bg-indigo-50/40 cursor-pointer transition"
                    >
                      <td className="px-4 py-3 font-mono font-bold text-indigo-600">{s.invoiceNumber}</td>
                      {isSuperAdmin && !selectedShopId && (
                        <td className="px-4 py-3 font-bold text-slate-700">{s.shopName || '-'}</td>
                      )}
                      <td className="px-4 py-3 text-slate-600">{new Date(s.saleDate).toLocaleString()}</td>
                      <td className="px-4 py-3 font-bold text-slate-800">
                        {s.customerName || t('Walk-in Customer', 'சில்லறை வாடிக்கையாளர்')}
                      </td>
                      <td className="px-4 py-3 text-center">{s.totalItems}</td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">₹{s.grandTotal.toFixed(2)}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="text-emerald-700 font-bold">₹{(s.paidAmount ?? s.grandTotal).toFixed(2)}</div>
                        {(s.balanceDue || 0) > 0 && (
                          <div className="text-[10px] font-bold text-rose-600">
                            {t('Due:', 'பாக்கி:')} ₹{s.balanceDue.toFixed(2)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                          {s.paymentMethod}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedBillId(s.saleId);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-xs transition"
                        >
                          {t('View Bill', 'பில் பார்')}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. Product-Wise Sales */}
      {activeTab === 'productSales' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b">
                <tr>
                  <th className="px-4 py-3">Product Name</th>
                  {isSuperAdmin && !selectedShopId && <th className="px-4 py-3">Shop</th>}
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Quantity Sold</th>
                  <th className="px-4 py-3 text-right">Revenue (₹)</th>
                  <th className="px-4 py-3 text-right">Cost (₹)</th>
                  <th className="px-4 py-3 text-right">Gross Profit (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {productSalesData.length === 0 ? (
                  <tr>
                    <td colSpan={isSuperAdmin && !selectedShopId ? 7 : 6} className="p-8 text-center text-slate-400">
                      No product sales recorded in selected date range.
                    </td>
                  </tr>
                ) : (
                  productSalesData.map((p, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-bold text-slate-900">{p.productName}</td>
                      {isSuperAdmin && !selectedShopId && (
                        <td className="px-4 py-3 font-bold text-slate-700">{p.shopName || '-'}</td>
                      )}
                      <td className="px-4 py-3 text-slate-500">{p.categoryName}</td>
                      <td className="px-4 py-3 text-right font-bold text-indigo-700">{p.totalQuantitySold}</td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">₹{p.totalSalesAmount.toFixed(2)}</td>
                      <td className="px-4 py-3 text-right text-rose-500">₹{p.totalCostAmount.toFixed(2)}</td>
                      <td className="px-4 py-3 text-right font-bold text-emerald-600">₹{p.grossProfit.toFixed(2)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Purchases Report */}
      {activeTab === 'purchases' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b">
                <tr>
                  <th className="px-4 py-3">Purchase #</th>
                  {isSuperAdmin && !selectedShopId && <th className="px-4 py-3">Shop</th>}
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3 text-center">Items</th>
                  <th className="px-4 py-3 text-right">Total Amount</th>
                  <th className="px-4 py-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {purchaseData.length === 0 ? (
                  <tr>
                    <td colSpan={isSuperAdmin && !selectedShopId ? 7 : 6} className="p-8 text-center text-slate-400">
                      No purchases found in selected date range.
                    </td>
                  </tr>
                ) : (
                  purchaseData.map((p) => (
                    <tr key={p.purchaseId} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-bold text-indigo-600">{p.purchaseNumber}</td>
                      {isSuperAdmin && !selectedShopId && (
                        <td className="px-4 py-3 font-bold text-slate-700">{p.shopName || '-'}</td>
                      )}
                      <td className="px-4 py-3 text-slate-600">{new Date(p.purchaseDate).toLocaleDateString()}</td>
                      <td className="px-4 py-3 font-medium text-slate-800">{p.supplierName || 'General Supplier'}</td>
                      <td className="px-4 py-3 text-center">{p.totalItems}</td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">₹{p.totalAmount.toFixed(2)}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          p.status === 'Completed' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}>
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. Inventory Valuation */}
      {activeTab === 'stock' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b">
                <tr>
                  <th className="px-4 py-3">Product Name</th>
                  {isSuperAdmin && !selectedShopId && <th className="px-4 py-3">Shop</th>}
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Available Stock</th>
                  <th className="px-4 py-3 text-right">Cost Price (₹)</th>
                  <th className="px-4 py-3 text-right">Valuation (₹)</th>
                  <th className="px-4 py-3 text-center">Stock Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {stockData.length === 0 ? (
                  <tr>
                    <td colSpan={isSuperAdmin && !selectedShopId ? 7 : 6} className="p-8 text-center text-slate-400">
                      No stock items found.
                    </td>
                  </tr>
                ) : (
                  stockData.map((s) => (
                    <tr key={s.productId} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-bold text-slate-900">{s.productName}</td>
                      {isSuperAdmin && !selectedShopId && (
                        <td className="px-4 py-3 font-bold text-slate-700">{s.shopName || '-'}</td>
                      )}
                      <td className="px-4 py-3 text-slate-500">{s.categoryName}</td>
                      <td className="px-4 py-3 text-right font-bold text-slate-800">
                        {s.currentStock} {s.unitName}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-500">₹{s.purchasePrice.toFixed(2)}</td>
                      <td className="px-4 py-3 text-right font-bold text-indigo-700">₹{s.stockValue.toFixed(2)}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          s.isLowStock ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {s.isLowStock ? 'Low Stock' : 'Sufficient'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {/* Bill & Payment Details Modal */}
      <BillDetailsModal saleId={selectedBillId} onClose={() => setSelectedBillId(null)} />
    </div>
  );
};
