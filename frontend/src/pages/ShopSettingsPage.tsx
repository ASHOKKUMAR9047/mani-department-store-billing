import React, { useState, useEffect } from 'react';
import { apiRequest } from '../api/client';
import { Shop } from '../types';
import { validateGstNumber } from '../utils/validators';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

interface BackupFileInfo {
  fileName: string;
  sizeBytes: number;
  createdAtUtc: string;
  backupType: string;
}

interface BackupStatusInfo {
  databaseProvider: string;
  databasePath: string;
  backupDirectory: string;
  backups: BackupFileInfo[];
}

interface CloudSyncStatusInfo {
  isCloudConfigured: boolean;
  isInternetAvailable: boolean;
  localSalesCount: number;
  lastSyncedAtUtc: string | null;
  message: string;
}

const getApiBaseUrl = () => {
  const desktopUrl = (window as unknown as { shopsmartDesktop?: { apiBaseUrl?: string } }).shopsmartDesktop?.apiBaseUrl;
  return desktopUrl || import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
};

export const ShopSettingsPage: React.FC = () => {
  const { updateShopName } = useAuth();
  const { lang } = useLanguage();
  const [shop, setShop] = useState<Shop | null>(null);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [paperWidth, setPaperWidth] = useState<'80mm' | '58mm'>(
    () => (localStorage.getItem('shopsmart_paper_width') === '58mm' ? '58mm' : '80mm')
  );
  const [backupStatus, setBackupStatus] = useState<BackupStatusInfo | null>(null);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatusInfo | null>(null);
  const [backupLoading, setBackupLoading] = useState(false);
  const [backupMessage, setBackupMessage] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);

  const [form, setForm] = useState({
    shopName: '',
    address: '',
    phoneNumber: '',
    email: '',
    gstNumber: '',
    invoiceFooter: '',
  });

  useEffect(() => {
    loadShop();
    loadBackupStatus();
  }, []);

  const loadBackupStatus = async () => {
    try {
      const [statusData, syncData] = await Promise.all([
        apiRequest<BackupStatusInfo>('/backup/status'),
        apiRequest<CloudSyncStatusInfo>('/backup/sync-status'),
      ]);
      setBackupStatus(statusData);
      setSyncStatus(syncData);
    } catch {
      // Ignore if endpoint unavailable
    }
  };

  const handlePaperWidthChange = (width: '80mm' | '58mm') => {
    setPaperWidth(width);
    localStorage.setItem('shopsmart_paper_width', width);
    document.body.setAttribute('data-paper-width', width);
  };

  const handleCreateBackup = async () => {
    setBackupLoading(true);
    setBackupMessage(null);
    setBackupError(null);
    try {
      const created = await apiRequest<BackupFileInfo>('/backup/create', { method: 'POST' });
      setBackupMessage(
        lang === 'ta'
          ? `பேக்கப் உருவாக்கப்பட்டது: ${created.fileName}`
          : `Backup created: ${created.fileName}`
      );
      await loadBackupStatus();
    } catch (err: any) {
      setBackupError(err.message || 'Backup failed');
    } finally {
      setBackupLoading(false);
    }
  };

  const handleDownloadBackup = async (fileName: string) => {
    try {
      const token = localStorage.getItem('shopsmart_token');
      const res = await fetch(`${getApiBaseUrl()}/backup/download/${encodeURIComponent(fileName)}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) throw new Error('Download failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setBackupError(err.message || 'Download failed');
    }
  };

  const handleRestoreExisting = async (fileName: string) => {
    if (!window.confirm(lang === 'ta' ? `${fileName} இலிருந்து டேட்டாவை மீட்டெடுக்கவா?` : `Restore database from ${fileName}? Current data will be backed up safely first.`)) {
      return;
    }
    setBackupLoading(true);
    setBackupMessage(null);
    setBackupError(null);
    try {
      const res = await apiRequest<{ message: string }>(`/backup/restore-existing?fileName=${encodeURIComponent(fileName)}`, {
        method: 'POST',
      });
      setBackupMessage(res.message);
      await loadBackupStatus();
    } catch (err: any) {
      setBackupError(err.message || 'Restore failed');
    } finally {
      setBackupLoading(false);
    }
  };

  const handleUploadRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!window.confirm(lang === 'ta' ? `${file.name} கோப்பை Restore செய்யவா?` : `Restore database from ${file.name}?`)) {
      e.target.value = '';
      return;
    }
    setBackupLoading(true);
    setBackupMessage(null);
    setBackupError(null);
    try {
      const token = localStorage.getItem('shopsmart_token');
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`${getApiBaseUrl()}/backup/restore`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Restore failed');
      setBackupMessage(data.message);
      await loadBackupStatus();
    } catch (err: any) {
      setBackupError(err.message || 'Restore failed');
    } finally {
      setBackupLoading(false);
      e.target.value = '';
    }
  };

  const handleCloudSync = async () => {
    setBackupLoading(true);
    setBackupMessage(null);
    setBackupError(null);
    try {
      const res = await apiRequest<{ success: boolean; message: string }>('/backup/sync-now', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      if (res.success) setBackupMessage(res.message);
      else setBackupError(res.message);
      await loadBackupStatus();
    } catch (err: any) {
      setBackupError(err.message || 'Sync failed');
    } finally {
      setBackupLoading(false);
    }
  };

  const loadShop = async () => {
    try {
      const data = await apiRequest<Shop>('/shops/current');
      setShop(data);
      setForm({
        shopName: data.shopName,
        address: data.address || '',
        phoneNumber: data.phoneNumber || '',
        email: data.email || '',
        gstNumber: data.gstNumber || '',
        invoiceFooter: data.invoiceFooter || '',
      });
    } catch (err: any) {
      console.error(err);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (form.gstNumber) {
      const gstVal = validateGstNumber(form.gstNumber);
      if (!gstVal.isValid) {
        setError(gstVal.message);
        return;
      }
    }

    setLoading(true);

    try {
      const updated = await apiRequest<Shop>('/shops/current', {
        method: 'PUT',
        body: form,
      });
      setShop(updated);
      if (updated?.shopName) {
        updateShopName(updated.shopName);
      }
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to update shop details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-6">
        <div>
          <h3 className="font-bold text-base text-slate-900">Shop Profile &amp; Invoice Settings</h3>
          <p className="text-xs text-slate-500 mt-1">
            These details appear on your printed customer receipts and invoice headers.
          </p>
          {shop && (
            <p className="text-[11px] text-slate-400 mt-0.5">
              Account registered: {new Date(shop.createdAt).toLocaleDateString()}
            </p>
          )}
        </div>

        {success && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl font-bold">
            Shop details updated successfully!
          </div>
        )}

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl font-bold">
            {error}
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Shop Name *</label>
              <input
                type="text"
                required
                value={form.shopName}
                onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                className="w-full px-3 py-2 text-xs font-semibold border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number *</label>
              <input
                type="text"
                required
                value={form.phoneNumber}
                onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 mb-1">Shop Address</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
                placeholder="Shop number, Street, Area, City, Pin"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">GSTIN (15-Character)</label>
              <input
                type="text"
                maxLength={15}
                value={form.gstNumber}
                onChange={(e) => setForm({ ...form, gstNumber: e.target.value.toUpperCase() })}
                placeholder="e.g. 33AAAAA0000A1Z5"
                className={`w-full px-3 py-2 text-xs border rounded-lg uppercase font-mono ${
                  form.gstNumber && !validateGstNumber(form.gstNumber).isValid
                    ? 'border-amber-400 bg-amber-50/30'
                    : form.gstNumber && validateGstNumber(form.gstNumber).isValid
                    ? 'border-emerald-500 bg-emerald-50/20'
                    : 'border-slate-200'
                }`}
              />
              <p
                className={`text-[10px] mt-1 ${
                  form.gstNumber && !validateGstNumber(form.gstNumber).isValid
                    ? 'text-amber-700 font-semibold'
                    : form.gstNumber && validateGstNumber(form.gstNumber).isValid
                    ? 'text-emerald-700 font-bold'
                    : 'text-slate-400'
                }`}
              >
                {validateGstNumber(form.gstNumber).message}
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Receipt Footer Note</label>
              <input
                type="text"
                value={form.invoiceFooter}
                onChange={(e) => setForm({ ...form, invoiceFooter: e.target.value })}
                placeholder="e.g. Thank you for shopping with us!"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-4 border-t flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs transition"
            >
              {loading ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>

      {/* Thermal Printer Settings */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-xs p-6 space-y-4">
        <div>
          <h3 className="text-sm font-black text-slate-900">
            {lang === 'ta' ? 'தெர்மல் பிரிண்டர் அளவு (Thermal Printer)' : 'Thermal Printer Paper Width'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'ta'
              ? 'உங்கள் பில் பிரிண்டருக்கு ஏற்ப 58mm அல்லது 80mm தேர்ந்தெடுக்கவும்.'
              : 'Choose 58mm (2-inch) or 80mm (3-inch) receipt width for offline POS printing.'}
          </p>
        </div>
        <div className="flex gap-3">
          {(['80mm', '58mm'] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => handlePaperWidthChange(w)}
              className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
                paperWidth === w
                  ? 'bg-indigo-600 text-white border-indigo-600'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {w === '80mm' ? '80mm (Standard 3-inch)' : '58mm (Compact 2-inch)'}
            </button>
          ))}
        </div>
      </div>

      {/* Offline Database Backup & Restore */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-xs p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-black text-slate-900">
              {lang === 'ta' ? 'டேட்டா பேக்கப் & ரீஸ்டோர் (Offline Backup & Restore)' : 'Database Backup & Restore'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'ta'
                ? 'தினமும் தானாக பேக்கப் எடுக்கப்படும். எப்போது வேண்டுமானாலும் பாதுகாப்பாக பேக்கப் / ரீஸ்டோர் செய்யலாம்.'
                : 'Automatic daily backups are saved locally. Create a manual backup or restore anytime.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={backupLoading}
              onClick={handleCreateBackup}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition disabled:opacity-50"
            >
              {backupLoading ? '...' : lang === 'ta' ? '+ புதிய பேக்கப் எடு' : '+ Create Backup Now'}
            </button>
            <label className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold cursor-pointer transition">
              {lang === 'ta' ? 'கோப்பிலிருந்து Restore (.db)' : 'Restore from File (.db)'}
              <input type="file" accept=".db" className="hidden" onChange={handleUploadRestore} />
            </label>
          </div>
        </div>

        {backupMessage && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-800">
            {backupMessage}
          </div>
        )}
        {backupError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs font-semibold text-red-700">
            {backupError}
          </div>
        )}

        {backupStatus && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px] bg-slate-50 p-3 rounded-xl border border-slate-100">
              <div>
                <span className="font-bold text-slate-500">Database Mode:</span>{' '}
                <span className="font-semibold text-slate-800">{backupStatus.databaseProvider}</span>
              </div>
              <div className="truncate" title={backupStatus.databasePath}>
                <span className="font-bold text-slate-500">Data File:</span>{' '}
                <span className="font-mono text-slate-700">{backupStatus.databasePath}</span>
              </div>
              <div className="sm:col-span-2 truncate" title={backupStatus.backupDirectory}>
                <span className="font-bold text-slate-500">Backup Folder:</span>{' '}
                <span className="font-mono text-slate-700">{backupStatus.backupDirectory}</span>
              </div>
            </div>

            {backupStatus.backups.length > 0 && (
              <div className="border border-slate-100 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-bold">
                    <tr>
                      <th className="px-3 py-2">File</th>
                      <th className="px-3 py-2">Type</th>
                      <th className="px-3 py-2">Size</th>
                      <th className="px-3 py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {backupStatus.backups.slice(0, 8).map((b) => (
                      <tr key={b.fileName} className="hover:bg-slate-50/60">
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-800">{b.fileName}</td>
                        <td className="px-3 py-2">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700">
                            {b.backupType}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-slate-600">{Math.round(b.sizeBytes / 1024)} KB</td>
                        <td className="px-3 py-2 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => handleDownloadBackup(b.fileName)}
                            className="text-indigo-600 hover:underline font-bold"
                          >
                            Download
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRestoreExisting(b.fileName)}
                            className="text-amber-700 hover:underline font-bold"
                          >
                            Restore
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {syncStatus && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-slate-600">
              <span className="font-bold text-slate-800">
                {lang === 'ta' ? 'கிளவுட் ஒத்திசைவு (Optional Cloud Sync):' : 'Optional Cloud Sync:'}
              </span>{' '}
              {syncStatus.message} ({syncStatus.localSalesCount} local bills)
            </div>
            <button
              type="button"
              disabled={backupLoading || !syncStatus.isCloudConfigured}
              onClick={handleCloudSync}
              className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-xs font-bold disabled:opacity-40"
            >
              {lang === 'ta' ? 'இப்போது Sync செய்' : 'Sync Now'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

