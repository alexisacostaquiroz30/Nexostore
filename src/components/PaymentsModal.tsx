import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { CurrencyCode, Payment, PaymentMethod, Sale } from '../types';
import { addSalePayment, deleteSalePayment, fetchSalePayments } from '../lib/store';
import {
  formatDateShort,
  formatMoney,
  getTodayISO,
  LIMITS,
  parseMoneyInput,
  PAYMENT_METHOD_LABELS,
  roundMoney,
} from '../lib/validation';

interface PaymentsModalProps {
  open: boolean;
  uid: string;
  currency: CurrencyCode;
  sale: Sale | null;
  onClose: () => void;
  onUpdated: (message: string) => void;
}

export function PaymentsModal({
  open,
  uid,
  currency,
  sale,
  onClose,
  onUpdated,
}: PaymentsModalProps) {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [paymentDate, setPaymentDate] = useState(getTodayISO());
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('nequi');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open || !sale) return;
    setError('');
    setPaymentDate(getTodayISO());
    setAmount('');
    setNotes('');
    setMethod(sale.paymentMethod || 'nequi');
    setLoading(true);
    fetchSalePayments(uid, sale.id)
      .then((list) => setPayments(list))
      .catch(() => setError('No se pudo cargar el historial de abonos.'))
      .finally(() => setLoading(false));
  }, [open, sale, uid]);

  if (!open || !sale) return null;

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const numAmount = roundMoney(parseMoneyInput(amount), currency);
    if (numAmount <= 0) {
      setError('Ingresa un monto mayor a 0.');
      return;
    }
    if (numAmount > sale.balanceDue + 0.009) {
      setError(`El abono no puede superar el saldo pendiente (${formatMoney(sale.balanceDue, currency)}).`);
      return;
    }

    setSaving(true);
    try {
      await addSalePayment(uid, sale, { paymentDate, amount: numAmount, method, notes }, currency);
      const updated = await fetchSalePayments(uid, sale.id);
      setPayments(updated);
      setAmount('');
      setNotes('');
      onUpdated('Abono registrado correctamente.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar el abono.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePayment = async (p: Payment) => {
    setSaving(true);
    setError('');
    try {
      await deleteSalePayment(sale, p, currency);
      setPayments((prev) => prev.filter((item) => item.id !== p.id));
      onUpdated('Abono eliminado y saldo actualizado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar el abono.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payments-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-zinc-200 rounded-xl my-auto overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200">
          <div className="min-w-0">
            <h2 id="payments-modal-title" className="font-display text-lg font-bold text-zinc-950">
              Abonos y pagos
            </h2>
            <p className="text-xs text-zinc-500 truncate">
              {sale.productName} · {sale.clientName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-2 text-zinc-400 hover:text-zinc-700 rounded-lg hover:bg-zinc-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {/* Summary */}
          <div className="grid grid-cols-3 gap-3 p-4 bg-zinc-50 border border-zinc-200 rounded-lg">
            <div>
              <p className="text-xs text-zinc-500">Total</p>
              <p className="text-sm font-mono font-semibold tabular-nums text-zinc-950 mt-0.5">
                {formatMoney(sale.salePrice, currency)}
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500">Pagado</p>
              <p className="text-sm font-mono font-semibold tabular-nums text-emerald-700 mt-0.5">
                {formatMoney(sale.amountPaid, currency)}
              </p>
            </div>
            <div>
              <p className="text-xs text-zinc-500">Saldo</p>
              <p className="text-sm font-mono font-bold tabular-nums text-amber-800 mt-0.5">
                {formatMoney(sale.balanceDue, currency)}
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {error}
            </div>
          )}

          {/* New payment form */}
          {sale.balanceDue > 0 ? (
            <form onSubmit={handleAdd} className="space-y-3 pb-5 border-b border-zinc-200">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-800">Registrar nuevo abono</span>
                <button
                  type="button"
                  onClick={() => setAmount(String(sale.balanceDue))}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                >
                  Saldar todo ({formatMoney(sale.balanceDue, currency)})
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:border-violet-600 focus:outline-none"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="Monto del abono"
                  className="px-3 py-2 text-sm font-mono tabular-nums bg-white border border-zinc-300 rounded-lg focus:border-violet-600 focus:outline-none"
                />
                <select
                  value={method}
                  onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                  className="px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:border-violet-600 focus:outline-none"
                >
                  {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                    <option key={m} value={m}>
                      {PAYMENT_METHOD_LABELS[m]}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                maxLength={LIMITS.notes}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Nota opcional (ej. transferencia Nequi)"
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg placeholder:text-zinc-400 focus:border-violet-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 px-4 bg-violet-700 text-white text-sm font-semibold rounded-lg hover:bg-violet-800 disabled:opacity-50 transition-colors"
              >
                {saving ? 'Guardando...' : 'Agregar abono'}
              </button>
            </form>
          ) : (
            <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800">
              Este pedido ya está pagado en su totalidad.
            </div>
          )}

          {/* History */}
          <div>
            <h3 className="text-xs font-semibold text-zinc-800 mb-3">Historial de pagos</h3>
            {loading ? (
              <div className="space-y-2">
                <div className="h-10 bg-zinc-100 rounded animate-pulse" />
                <div className="h-10 bg-zinc-100 rounded animate-pulse" />
              </div>
            ) : payments.length === 0 ? (
              <p className="text-xs text-zinc-500">Aún no hay abonos registrados para esta venta.</p>
            ) : (
              <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-lg">
                {payments.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-mono font-semibold tabular-nums text-zinc-950">
                        {formatMoney(p.amount, currency)}
                      </p>
                      <p className="text-xs text-zinc-500 truncate">
                        {formatDateShort(p.paymentDate)} · {PAYMENT_METHOD_LABELS[p.method]}
                        {p.notes ? ` · ${p.notes}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleDeletePayment(p)}
                      aria-label="Eliminar abono"
                      className="p-1.5 text-zinc-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
