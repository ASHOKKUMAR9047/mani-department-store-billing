import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  IconDashboard,
  IconPOS,
  IconProducts,
  IconPurchases,
  IconInventory,
  IconReports,
  IconUsers,
  IconSettings,
  IconLogout,
} from './Icons';

interface SidebarProps {
  currentTab: string;
  onSelectTab: (tab: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentTab, onSelectTab }) => {
  const { user, shopName, logout } = useAuth();
  const { t } = useLanguage();
  const isSuperAdmin = user?.role === 'SuperAdmin';
  const isOwnerOrAdmin = user?.role === 'SuperAdmin' || user?.role === 'ShopOwner';

  // Navigation for SuperAdmin vs Shop Users
  const navItems = isSuperAdmin
    ? [
        { id: 'dashboard', label: t('Platform Overview', 'முகப்பு'), icon: IconDashboard },
        { id: 'shops', label: t('Shops Management', 'கடைகள்'), icon: IconSettings, highlight: true },
        { id: 'reports', label: t('Reports & Analytics', 'அறிக்கைகள்'), icon: IconReports },
        { id: 'users', label: t('All Users', 'அனைத்து பயனர்கள்'), icon: IconUsers },
      ]
    : [
        { id: 'dashboard', label: t('Home', 'முகப்பு'), icon: IconDashboard, section: 'daily' },
        { id: 'pos', label: t('New Bill', 'பில் போட'), icon: IconPOS, highlight: true, section: 'daily' },
        { id: 'products', label: t('Products & Price', 'பொருட்கள் & விலை'), icon: IconProducts, section: 'daily' },
        { id: 'purchases', label: t('Buy Stock', 'சரக்கு வாங்க'), icon: IconPurchases, section: 'daily' },
        { id: 'inventory', label: t('Stock Check', 'இருப்பு & சேதம்'), icon: IconInventory, section: 'daily' },
        { id: 'customers', label: t('Customer Credit', 'வாடிக்கையாளர் கடன்'), icon: IconUsers, section: 'accounts' },
        { id: 'suppliers', label: t('Supplier Dues', 'சப்ளையர் பாக்கி'), icon: IconPurchases, section: 'accounts' },
        { id: 'reports', label: t('Sales & Profit', 'விற்பனை & லாபம்'), icon: IconReports, restricted: !isOwnerOrAdmin, section: 'accounts' },
        { id: 'users', label: t('Cashiers / Staff', 'கேஷியர்கள்'), icon: IconUsers, restricted: !isOwnerOrAdmin, section: 'accounts' },
        { id: 'settings', label: t('Shop Details', 'கடை விபரம்'), icon: IconSettings, restricted: !isOwnerOrAdmin, section: 'accounts' },
      ];

  return (
    <aside className="w-64 bg-slate-900 text-white flex flex-col shrink-0 min-h-screen border-r border-slate-800">
      {/* Brand Header */}
      <div className="p-5 border-b border-slate-800 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-emerald-400 flex items-center justify-center font-black text-xl shadow-lg">
          S
        </div>
        <div className="overflow-hidden">
          <h1 className="font-bold text-lg leading-tight tracking-tight text-white truncate">
            ShopSmart
          </h1>
          <p className="text-xs text-emerald-400 font-medium truncate">
            {isSuperAdmin ? 'Super Admin Portal' : shopName || 'Retail Management'}
          </p>
        </div>
      </div>

      {/* Nav Menu */}
      <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
        {navItems.map((item: any, idx: number) => {
          if (item.restricted) return null;
          const active = currentTab === item.id;
          const Icon = item.icon;
          const showDailyHeader = !isSuperAdmin && idx === 0;
          const showAccountsHeader = !isSuperAdmin && item.id === 'customers';

          return (
            <React.Fragment key={item.id}>
              {showDailyHeader && (
                <p className="px-3 pt-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {t('Daily Work', 'தினசரி வேலை')}
                </p>
              )}
              {showAccountsHeader && (
                <p className="px-3 pt-4 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 border-t border-slate-800/80 mt-3">
                  {t('Accounts & Setup', 'கணக்கு & அமைப்புகள்')}
                </p>
              )}
              <button
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                  active
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30 font-bold'
                    : item.highlight
                    ? 'bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span>{item.label}</span>
              </button>
            </React.Fragment>
          );
        })}
      </nav>

      {/* Current User & Logout */}
      <div className="p-4 border-t border-slate-800 bg-slate-950/40">
        <div className="flex items-center justify-between">
          <div className="overflow-hidden">
            <p className="text-sm font-semibold text-white truncate">{user?.name}</p>
            <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
              {user?.role}
            </span>
          </div>
          <button
            onClick={logout}
            title="Log Out"
            className="p-2 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition"
          >
            <IconLogout className="w-5 h-5" />
          </button>
        </div>
      </div>
    </aside>
  );
};
