import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { DashboardSummary, RecentSaleSummary, TopProduct, CurrentStockItem } from '../types';
import { IconPOS, IconPurchases, IconProducts, IconInventory } from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { BillDetailsModal } from '../components/BillDetailsModal';

interface DashboardPageProps {
  onNavigate: (tab: string) => void;
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const { t } = useLanguage();
  const isSuperAdmin = user?.role === 'SuperAdmin';
  const isOwnerOrAdmin = user?.role === 'SuperAdmin' || user?.role === 'ShopOwner';

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [recentSales, setRecentSales] = useState<RecentSaleSummary[]>([]);
  const [topProducts, setTopProducts] = useState<TopProduct[]>([]);
  const [lowStock, setLowStock] = useState<CurrentStockItem[]>([]);
  const [selectedBillId, setSelectedBillId] = useState<string | null>(null);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      const [sum, rec, top, low] = await Promise.all([
        apiRequest<DashboardSummary>('/dashboard/summary'),
        apiRequest<RecentSaleSummary[]>('/dashboard/recent-sales?limit=10'),
        apiRequest<TopProduct[]>('/dashboard/top-products?limit=5'),
        apiRequest<CurrentStockItem[]>('/dashboard/low-stock?limit=5'),
      ]);
      setSummary(sum);
      setRecentSales(rec);
      setTopProducts(top);
      setLowStock(low);
    } catch (err) {
      console.error('Failed to load dashboard', err);
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        {isSuperAdmin ? (
          <div>
            <h3 className="font-bold text-slate-800 text-lg">{t('Platform Administration', 'பிளாட்பார்ம் நிர்வாகம்')}</h3>
            <p className="text-xs text-slate-500">{t('Super Admin overview and multi-tenant management', 'அனைத்து கடைகளின் மேலாண்மை')}</p>
          </div>
        ) : (
          <div>
            <h3 className="font-bold text-slate-800 text-lg">{t('Daily Operations', 'தினசரி கடை செயல்பாடுகள்')}</h3>
            <p className="text-xs text-slate-500">{t('Fast shortcuts for billing and stock management', 'பில்லிங் மற்றும் ஸ்டாக் சரிபார்க்க விரைவு பட்டன்கள்')}</p>
          </div>
        )}
        <div className="flex flex-wrap gap-2.5">
          {isSuperAdmin ? (
            <>
              <button
                onClick={() => onNavigate('shops')}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-bold shadow-md shadow-indigo-600/20 transition"
              >
                🏪 {t('Onboard New Shop', 'புதிய கடை சேர்க்க')}
              </button>
              <button
                onClick={() => onNavigate('reports')}
                className="flex items-center gap-2 px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-sm font-semibold transition"
              >
                📊 {t('View Profit Reports', 'லாப அறிக்கை')}
              </button>
              <button
                onClick={() => onNavigate('users')}
                className="flex items-center gap-2 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-sm font-semibold transition"
              >
                👥 {t('Platform User Accounts', 'பயனர் கணக்குகள்')}
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => onNavigate('pos')}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-bold shadow-md shadow-emerald-600/20 transition"
              >
                <IconPOS className="w-4 h-4" />
                {t('New Bill (POS)', 'புதிய பில் (POS)')}
              </button>
              <button
                onClick={() => onNavigate('purchases')}
                className="flex items-center gap-2 px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-sm font-semibold transition"
              >
                <IconPurchases className="w-4 h-4" />
                {t('New Purchase', 'புதிய கொள்முதல்')}
              </button>
              <button
                onClick={() => onNavigate('products')}
                className="flex items-center gap-2 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-sm font-semibold transition"
              >
                <IconProducts className="w-4 h-4" />
                {t('Add Product', 'பொருள் சேர்க்க')}
              </button>
              <button
                onClick={() => onNavigate('inventory')}
                className="flex items-center gap-2 px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg text-sm font-semibold transition"
              >
                <IconInventory className="w-4 h-4" />
                {t('Low Stock', 'குறைந்த சரக்கு')} ({summary?.lowStockCount || 0})
              </button>
            </>
          )}
        </div>
      </div>

      {/* KPI Cards Grid (Today's Sales + Today's Profit + Stock Overview on ONE screen) */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3.5">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t("Today's Sales", 'இன்றைய விற்பனை')}</p>
          <p className="text-2xl font-black text-slate-900 mt-1">₹{summary?.todaysSales?.toFixed(2) || '0.00'}</p>
          <p className="text-[11px] text-emerald-600 font-semibold mt-1">{t('Completed bills', 'முடிந்த பில்கள்')}</p>
        </div>

        {isOwnerOrAdmin && (
          <div className="bg-emerald-50/70 p-4 rounded-xl border border-emerald-200 shadow-xs">
            <p className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">{t("Today's Profit", 'இன்றைய லாபம்')}</p>
            <p className={`text-2xl font-black mt-1 ${(summary?.todaysProfit || 0) >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
              ₹{summary?.todaysProfit?.toFixed(2) || '0.00'}
            </p>
            <p className="text-[11px] text-emerald-700 font-semibold mt-1">{t('Estimated net margin', 'உண்மை லாபம் (Est.)')}</p>
          </div>
        )}

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t("Today's Bills", 'இன்றைய பில்கள்')}</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{summary?.todaysBillsCount || 0}</p>
          <p className="text-[11px] text-slate-500 font-semibold mt-1">{t('Customers served', 'வாடிக்கையாளர்கள்')}</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('Total Products', 'மொத்த பொருட்கள்')}</p>
          <p className="text-2xl font-black text-indigo-600 mt-1">{summary?.totalProducts || 0}</p>
          <p className="text-[11px] text-slate-500 font-semibold mt-1">{t('Catalog items', 'பட்டியலில் உள்ளவை')}</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('Available Stock', 'மொத்த இருப்பு')}</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{summary?.totalStockItems?.toFixed(0) || '0'}</p>
          <p className="text-[11px] text-slate-500 font-semibold mt-1">{t('Units on shelf', 'கடையில் உள்ளவை')}</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t('Low Stock', 'குறைந்த சரக்கு')}</p>
          <p className={`text-2xl font-black mt-1 ${(summary?.lowStockCount || 0) > 0 ? 'text-rose-600' : 'text-slate-900'}`}>
            {summary?.lowStockCount || 0}
          </p>
          <p className="text-[11px] text-rose-500 font-semibold mt-1">{t('Needs reordering', 'உடனே வாங்க வேண்டும்')}</p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">{t("Today's Purchases", 'இன்றைய கொள்முதல்')}</p>
          <p className="text-2xl font-black text-slate-900 mt-1">₹{summary?.todaysPurchases?.toFixed(2) || '0.00'}</p>
          <p className="text-[11px] text-slate-500 font-semibold mt-1">{t('Stock received', 'வந்த சரக்கு')}</p>
        </div>
      </div>

      {/* Tables Row: Recent Sales & Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Sales */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h4 className="font-bold text-slate-800 text-sm">{t('Recent Sales', 'சமீபத்திய பில்கள்')}</h4>
            <button
              onClick={() => onNavigate('reports')}
              className="text-xs font-bold text-indigo-600 hover:text-indigo-800"
            >
              {t('View All', 'அனைத்தும் பார்க்க')}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-2.5">{t('Invoice #', 'பில் எண்')}</th>
                  <th className="px-4 py-2.5">{t('Customer', 'வாடிக்கையாளர்')}</th>
                  <th className="px-4 py-2.5">{t('Method', 'முறை')}</th>
                  <th className="px-4 py-2.5 text-right">{t('Amount', 'தொகை')}</th>
                  <th className="px-4 py-2.5 text-right">{t('Details', 'விபரம்')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {recentSales.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="p-4 text-center text-slate-400">
                      {t('No sales recorded today yet.', 'இன்று இன்னும் விற்பனை பதிவாகவில்லை.')}
                    </td>
                  </tr>
                ) : (
                  recentSales.map((s) => (
                    <tr
                      key={s.id}
                      onClick={() => setSelectedBillId(s.id)}
                      className="hover:bg-indigo-50/40 cursor-pointer transition"
                    >
                      <td className="px-4 py-2.5">
                        <div className="font-bold text-indigo-700">{s.invoiceNumber}</div>
                        <div className="text-[10px] text-slate-400">
                          {new Date(s.saleDate).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} • {s.itemCount} {t('items', 'பொருட்கள்')}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 font-semibold text-slate-700">
                        {s.customerName || t('Walk-in', 'சில்லறை')}
                      </td>
                      <td className="px-4 py-2.5">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                          {s.paymentMethod}
                        </span>
                        {(s.balanceDue || 0) > 0 && (
                          <div className="text-[10px] font-bold text-rose-600 mt-0.5">
                            {t('Due:', 'பாக்கி:')} ₹{s.balanceDue?.toFixed(2)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold text-slate-900">
                        ₹{s.grandTotal.toFixed(2)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <span className="text-[11px] font-bold text-indigo-600 hover:underline">
                          {t('View Bill', 'பார்')}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Top Selling Products */}
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <h4 className="font-bold text-slate-800 text-sm">{t('Top Selling Products', 'அதிகம் விற்பனையானவை')}</h4>
            <span className="text-xs text-slate-400 font-medium">{t('By Quantity', 'அளவு வாரியாக')}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-2.5">{t('Product', 'பொருள்')}</th>
                  <th className="px-4 py-2.5 text-right">{t('Quantity Sold', 'விற்ற அளவு')}</th>
                  <th className="px-4 py-2.5 text-right">{t('Revenue', 'விற்பனை தொகை')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {topProducts.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="p-4 text-center text-slate-400">
                      {t('No products sold yet.', 'இன்னும் பொருட்கள் விற்கப்படவில்லை.')}
                    </td>
                  </tr>
                ) : (
                  topProducts.map((p) => (
                    <tr key={p.productId} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 font-bold text-slate-800">{p.productName}</td>
                      <td className="px-4 py-2.5 text-right text-emerald-600 font-bold">{p.quantitySold}</td>
                      <td className="px-4 py-2.5 text-right font-bold text-slate-900">
                        ₹{p.totalRevenue.toFixed(2)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Low Stock Alerts */}
      {lowStock.length > 0 && (
        <div className="bg-rose-50/50 border border-rose-200 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse"></span>
              <h4 className="font-bold text-rose-900 text-sm">
                {t('Attention: Low Stock Products', 'கவனம்: சரக்கு குறைவாக உள்ள பொருட்கள்')}
              </h4>
            </div>
            <button
              onClick={() => onNavigate('inventory')}
              className="text-xs font-bold text-rose-700 hover:text-rose-900 underline"
            >
              {t('Adjust Stock', 'ஸ்டாக் சரிபார்க்க')}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {lowStock.map((item) => (
              <div key={item.productId} className="bg-white p-3 rounded-lg border border-rose-100 shadow-2xs">
                <p className="font-bold text-slate-800 text-xs truncate">{item.productName}</p>
                <div className="flex items-center justify-between mt-1 text-[11px]">
                  <span className="text-slate-500">{t('Current:', 'இருப்பு:')} <strong className="text-rose-600">{item.currentStock} {item.unitName}</strong></span>
                  <span className="text-slate-400">{t('Min:', 'குறைந்தபட்சம்:')} {item.minimumStock}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
      {/* Bill & Payment Details Modal */}
      <BillDetailsModal saleId={selectedBillId} onClose={() => setSelectedBillId(null)} />
    </div>
  );
};

