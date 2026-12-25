import React from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

interface NavbarProps {
  title: string;
}

export const Navbar: React.FC<NavbarProps> = ({ title }) => {
  const { shopName, user } = useAuth();
  const { lang, setLang, t } = useLanguage();

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between sticky top-0 z-10 shadow-xs">
      <div>
        <h2 className="text-xl font-bold text-slate-800 tracking-tight">{title}</h2>
      </div>

      <div className="flex items-center gap-4">
        {/* Language Toggle Pill */}
        <div
          className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 shadow-2xs"
          role="group"
          aria-label="Language Switcher"
        >
          <button
            type="button"
            onClick={() => setLang('en')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
              lang === 'en'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => setLang('ta')}
            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
              lang === 'ta'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            தமிழ்
          </button>
        </div>

        <div className="text-right hidden sm:block">
          <p className="text-sm font-semibold text-slate-700">{shopName || 'ShopSmart Cloud'}</p>
          <p className="text-xs text-slate-400">
            {t('Signed in as', 'உள்நுழைந்தவர்:')} {user?.name}
          </p>
        </div>
        <div className="w-9 h-9 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold flex items-center justify-center text-sm shadow-xs">
          {user?.name?.[0]?.toUpperCase() || 'U'}
        </div>
      </div>
    </header>
  );
};

