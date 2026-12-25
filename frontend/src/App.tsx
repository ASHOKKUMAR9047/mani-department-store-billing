import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { LoginPage } from './pages/LoginPage';
import { Sidebar } from './components/Sidebar';
import { Navbar } from './components/Navbar';
import { DashboardPage } from './pages/DashboardPage';
import { BillingPosPage } from './pages/BillingPosPage';
import { ProductsPage } from './pages/ProductsPage';
import { PurchasesPage } from './pages/PurchasesPage';
import { InventoryPage } from './pages/InventoryPage';
import { ReportsPage } from './pages/ReportsPage';
import { ShopSettingsPage } from './pages/ShopSettingsPage';
import { UsersPage } from './pages/UsersPage';
import { ShopsPage } from './pages/ShopsPage';
import { CustomersPage } from './pages/CustomersPage';
import { SuppliersPage } from './pages/SuppliersPage';

const AppContent: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const { t } = useLanguage();
  const [currentTab, setCurrentTab] = useState<string>(() => {
    const tabParam = new URLSearchParams(window.location.search).get('tab');
    return tabParam || 'dashboard';
  });

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  const getTabTitle = () => {
    switch (currentTab) {
      case 'dashboard':
        return user?.role === 'SuperAdmin'
          ? t('Super Admin Overview', 'சூப்பர் அட்மின் முகப்பு')
          : t('Home — Sales & Profit', 'முகப்பு — விற்பனை & லாபம்');
      case 'shops':
        return t('Multi-Shop Management', 'கடைகள் மேலாண்மை');
      case 'pos':
        return t('New Bill (POS)', 'பில் போட (Billing)');
      case 'products':
        return t('Products & Price List', 'பொருட்கள் & விலை பட்டியல்');
      case 'purchases':
        return t('Buy Stock (Purchase)', 'சரக்கு வாங்க (Purchase)');
      case 'inventory':
        return t('Stock Check & Damage', 'இருப்பு & சேதம் சரிபார்க்க');
      case 'customers':
        return t('Customer Credit (Khata)', 'வாடிக்கையாளர் கடன் கணக்கு');
      case 'suppliers':
        return t('Supplier Dues', 'சப்ளையர் பாக்கி கணக்கு');
      case 'reports':
        return t('Sales & Profit Reports', 'விற்பனை & லாப அறிக்கைகள்');
      case 'users':
        return user?.role === 'SuperAdmin'
          ? t('Platform User Accounts', 'பயனர் கணக்குகள்')
          : t('Cashiers & Staff', 'கேஷியர்கள் & ஊழியர்கள்');
      case 'settings':
        return t('Shop Details & Receipt', 'கடை விபரம் & பில் அமைப்பு');
      default:
        return 'ShopSmart';
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans selection:bg-indigo-500 selection:text-white">
      {/* Sidebar Navigation */}
      <Sidebar currentTab={currentTab} onSelectTab={setCurrentTab} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Navbar title={getTabTitle()} />

        <main className="flex-1 overflow-y-auto">
          {currentTab === 'dashboard' && <DashboardPage onNavigate={setCurrentTab} />}
          {currentTab === 'shops' && <ShopsPage />}
          {currentTab === 'pos' && <BillingPosPage />}
          {currentTab === 'products' && <ProductsPage />}
          {currentTab === 'purchases' && <PurchasesPage />}
          {currentTab === 'inventory' && <InventoryPage />}
          {currentTab === 'customers' && <CustomersPage />}
          {currentTab === 'suppliers' && <SuppliersPage />}
          {currentTab === 'reports' && <ReportsPage />}
          {currentTab === 'users' && <UsersPage />}
          {currentTab === 'settings' && <ShopSettingsPage />}
        </main>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <LanguageProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </LanguageProvider>
  );
};

export default App;
