import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api/client';
import { Invoice } from '../types';
import { IconPrinter } from './Icons';
import { useLanguage } from '../context/LanguageContext';

interface BillDetailsModalProps {
  saleId: string | null;
  onClose: () => void;
}

export const BillDetailsModal: React.FC<BillDetailsModalProps> = ({ saleId, onClose }) => {
  const { t } = useLanguage();
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!saleId) {
      setInvoice(null);
      return;
    }
    let active = true;
    const loadInvoice = async () => {
      setLoading(true);
      setError(null);
      try {
        const data = await apiRequest<Invoice>(`/sales/${saleId}/invoice`);
        if (active) setInvoice(data);
      } catch (err: any) {
        if (active) setError(err.message || 'Failed to load bill details');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadInvoice();
    return () => {
      active = false;
    };
  }, [saleId]);

  if (!saleId) return null;

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b pb-3">
          <h3 className="font-black text-base text-slate-900">
            {t('Bill & Payment Details', 'பில் & பேமெண்ட் விபரம்')}
          </h3>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 text-sm font-bold px-2 py-0.5"
          >
            ✕
          </button>
        </div>

        {loading && (
          <div className="py-10 text-center text-xs text-slate-400 font-semibold">
            {t('Loading bill details...', 'பில் விபரம் ஏற்றப்படுகிறது...')}
          </div>
        )}

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg font-medium">
            {error}
          </div>
        )}

        {invoice && !loading && (
          <>
            <div id="printable-receipt" className="p-4 border border-dashed border-slate-300 rounded-xl font-mono text-xs text-slate-800 space-y-2.5 bg-slate-50/50">
              <div className="text-center space-y-0.5">
                <h2 className="font-bold text-sm text-slate-900 uppercase">{invoice.shopName}</h2>
                {invoice.shopAddress && <p className="text-[10px] text-slate-500">{invoice.shopAddress}</p>}
                <p className="text-[10px] text-slate-500">Ph: {invoice.shopPhone}</p>
              </div>

              <div className="border-t border-b border-dashed border-slate-300 py-2 text-[11px] space-y-1 font-sans">
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('Invoice:', 'பில் எண்:')}</span>
                  <span className="font-bold font-mono text-indigo-700">{invoice.invoiceNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('Date & Time:', 'தேதி & நேரம்:')}</span>
                  <span className="font-semibold">{new Date(invoice.saleDate).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('Customer:', 'வாடிக்கையாளர்:')}</span>
                  <span className="font-bold text-slate-900">
                    {invoice.customerName || t('Walk-in Customer', 'சில்லறை வாடிக்கையாளர்')}
                    {invoice.customerPhone ? ` (${invoice.customerPhone})` : ''}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">{t('Cashier:', 'பில் போட்டவர்:')}</span>
                  <span className="font-semibold">{invoice.cashierName}</span>
                </div>
              </div>

              {/* Items List */}
              <div className="divide-y divide-dashed divide-slate-200">
                {invoice.items.map((item, idx) => (
                  <div key={idx} className="py-1.5 flex justify-between text-[11px]">
                    <div className="pr-2">
                      <p className="font-semibold text-slate-900">{item.productName}</p>
                      <p className="text-[10px] text-slate-500">
                        {item.quantity} {item.unitName} × ₹{item.unitPrice.toFixed(2)}
                        {item.returnedQuantity > 0 && (
                          <span className="ml-1.5 text-rose-600 font-bold">
                            ({t('Returned:', 'திரும்பப் பெற்றது:')} {item.returnedQuantity})
                          </span>
                        )}
                      </p>
                    </div>
                    <span className="font-bold text-slate-900">₹{item.totalAmount.toFixed(2)}</span>
                  </div>
                ))}
              </div>

              {/* Totals & Payment Breakdown */}
              <div className="border-t border-dashed border-slate-300 pt-2 space-y-1 text-xs">
                <div className="flex justify-between">
                  <span>{t('Subtotal:', 'கூட்டுத்தொகை:')}</span>
                  <span>₹{invoice.subTotal.toFixed(2)}</span>
                </div>
                {invoice.discount > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>{t('Discount:', 'தள்ளுபடி:')}</span>
                    <span>-₹{invoice.discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between font-black text-sm border-t pt-1 text-slate-900">
                  <span>{t('Grand Total:', 'மொத்த பில்:')}</span>
                  <span>₹{invoice.grandTotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-emerald-700 font-bold pt-1">
                  <span>{t('Paid Amount:', 'செலுத்திய தொகை:')} ({invoice.paymentMethod})</span>
                  <span>₹{invoice.paidAmount.toFixed(2)}</span>
                </div>
                {invoice.balanceDue > 0 && (
                  <div className="flex justify-between text-rose-600 font-bold">
                    <span>{t('Balance Due (Udhaar):', 'கடன் பாக்கி:')}</span>
                    <span>₹{invoice.balanceDue.toFixed(2)}</span>
                  </div>
                )}
              </div>

              {/* Split Payment Breakdown */}
              {invoice.payments && invoice.payments.length > 0 && (
                <div className="border-t border-dashed border-slate-300 pt-2 text-[11px] font-sans">
                  <p className="font-bold text-slate-600 mb-1">
                    {t('Payment Split Breakdown:', 'பிரித்து செலுத்திய விபரம்:')}
                  </p>
                  <div className="space-y-0.5">
                    {invoice.payments.map((p, idx) => (
                      <div key={idx} className="flex justify-between text-slate-700">
                        <span>• {p.paymentMethod}</span>
                        <span className="font-bold font-mono">₹{p.amount.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition"
              >
                <IconPrinter className="w-4 h-4" />
                {t('Print Bill', 'பில் பிரிண்ட்')}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold transition"
              >
                {t('Close', 'மூடு')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
