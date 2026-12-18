import React, { useMemo } from 'react';
import { MessageCircle, Receipt, Wallet } from 'lucide-react';
import { CurrencyCode, Sale, UserProfile } from '../types';
import {
  buildDebtReminderMessage,
  buildWhatsAppUrl,
  formatDateShort,
  formatMoney,
  SALE_CATEGORY_LABELS,
} from '../lib/validation';

interface FiadosViewProps {
  sales: Sale[];
  profile: UserProfile;
  onOpenPayments: (sale: Sale) => void;
  onOpenReceipt: (sale: Sale) => void;
}

export function FiadosView({
  sales,
  profile,
  onOpenPayments,
  onOpenReceipt,
}: FiadosViewProps) {
  const cur: CurrencyCode = profile.currency || 'COP';

  const debtSales = useMemo(() => sales.filter((s) => s.balanceDue > 0), [sales]);
  const totalDebt = useMemo(
    () => debtSales.reduce((acc, s) => acc + s.balanceDue, 0),
    [debtSales]
  );

  const grouped = useMemo(() => {
    const map = new Map<
      string,
      { key: string; name: string; phone: string; total: number; items: Sale[] }
    >();
    for (const s of debtSales) {
      const key = s.clientId || s.clientName.toLowerCase();
      const prev = map.get(key) || {
        key,
        name: s.clientName,
        phone: s.clientPhone,
        total: 0,
        items: [],
      };
      prev.total += s.balanceDue;
      prev.items.push(s);
      if (!prev.phone && s.clientPhone) prev.phone = s.clientPhone;
      map.set(key, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [debtSales]);

  return (
    <div className="space-y-6">
      {/* Header Summary */}
      <div className="bg-white border border-zinc-200 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-zinc-500">Total pendiente por cobrar (fiado)</p>
          <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-amber-800">
            {formatMoney(totalDebt, cur)}
          </p>
        </div>
        <div className="flex items-center gap-6 text-sm text-zinc-600">
          <div>
            <p className="text-xs text-zinc-400">Clientes con saldo</p>
            <p className="font-mono text-lg font-semibold tabular-nums text-zinc-950">
              {grouped.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-zinc-400">Pedidos por saldar</p>
            <p className="font-mono text-lg font-semibold tabular-nums text-zinc-950">
              {debtSales.length}
            </p>
          </div>
        </div>
      </div>

      {grouped.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center">
          <p className="font-display text-base font-bold text-zinc-950">
            No tienes fiados ni saldos pendientes
          </p>
          <p className="text-sm text-zinc-500 mt-1.5">
            Cuando registres una venta con anticipo o a crédito, aparecerá aquí agrupada por cliente
            para llevar el control de abonos.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {grouped.map((group) => {
            const reminderUrl = buildWhatsAppUrl(
              group.phone,
              buildDebtReminderMessage(group.name, group.items, profile)
            );
            return (
              <section
                key={group.key}
                className="bg-white border border-zinc-200 rounded-xl overflow-hidden"
              >
                <div className="px-5 py-4 bg-zinc-50 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-zinc-950">
                      {group.name}
                    </h2>
                    <p className="text-xs text-zinc-500">
                      {group.phone || 'Sin WhatsApp registrado'} · {group.items.length}{' '}
                      {group.items.length === 1 ? 'pedido con saldo' : 'pedidos con saldo'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <p className="text-[11px] text-zinc-500">Saldo total</p>
                      <p className="font-mono text-base font-bold tabular-nums text-amber-800">
                        {formatMoney(group.total, cur)}
                      </p>
                    </div>
                    <a
                      href={reminderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-lg transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="w-4 h-4" />
                      Recordar
                    </a>
                  </div>
                </div>

                <div className="divide-y divide-zinc-100">
                  {group.items.map((s) => (
                    <div
                      key={s.id}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-zinc-950 truncate">
                          {s.productName}
                        </p>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          {formatDateShort(s.saleDate)} · {SALE_CATEGORY_LABELS[s.category]} ·{' '}
                          {s.status === 'entregado' ? 'Entregado' : 'Pendiente'}
                        </p>
                      </div>

                      <div className="flex items-center gap-5 text-xs">
                        <div className="text-right">
                          <p className="text-zinc-400">Pagado</p>
                          <p className="font-mono font-semibold tabular-nums text-emerald-700">
                            {formatMoney(s.amountPaid, cur)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-zinc-400">Debe</p>
                          <p className="font-mono font-bold tabular-nums text-amber-800">
                            {formatMoney(s.balanceDue, cur)}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenPayments(s)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          Abonar
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenReceipt(s)}
                          title="Ver comprobante"
                          className="p-1.5 text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 rounded-lg"
                        >
                          <Receipt className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
