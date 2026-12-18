import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Check, MessageCircle, Plus } from 'lucide-react';
import {
  CurrencyCode,
  Expense,
  NavSection,
  PeriodPreset,
  Sale,
  SaleCategory,
  UserProfile,
} from '../types';
import {
  buildDebtReminderMessage,
  buildWhatsAppUrl,
  formatDateShort,
  formatMoney,
  isDateInPeriod,
  SALE_CATEGORY_LABELS,
} from '../lib/validation';

interface DashboardViewProps {
  sales: Sale[];
  expenses: Expense[];
  profile: UserProfile;
  period: PeriodPreset;
  selectedMonth: string;
  onPeriodChange: (p: PeriodPreset) => void;
  onMonthChange: (m: string) => void;
  onNewSale: () => void;
  onNavigate: (section: NavSection) => void;
  onMarkDelivered: (sale: Sale) => void;
}

const PERIOD_OPTIONS: { id: PeriodPreset; label: string }[] = [
  { id: 'hoy', label: 'Hoy' },
  { id: 'semana', label: 'Esta semana' },
  { id: 'mes', label: 'Este mes' },
  { id: 'mes_especifico', label: 'Otro mes' },
  { id: 'todo', label: 'Todo' },
];

export function DashboardView({
  sales,
  expenses,
  profile,
  period,
  selectedMonth,
  onPeriodChange,
  onMonthChange,
  onNewSale,
  onNavigate,
  onMarkDelivered,
}: DashboardViewProps) {
  const cur: CurrencyCode = profile.currency || 'COP';

  const periodSales = useMemo(
    () => sales.filter((s) => isDateInPeriod(s.saleDate, period, selectedMonth)),
    [sales, period, selectedMonth]
  );

  const periodExpenses = useMemo(
    () => expenses.filter((e) => isDateInPeriod(e.expenseDate, period, selectedMonth)),
    [expenses, period, selectedMonth]
  );

  const totalRevenue = useMemo(
    () => periodSales.reduce((acc, s) => acc + s.salePrice, 0),
    [periodSales]
  );

  const grossProfit = useMemo(
    () => periodSales.reduce((acc, s) => acc + s.netProfit, 0),
    [periodSales]
  );

  const totalExpenses = useMemo(
    () => periodExpenses.reduce((acc, e) => acc + e.amount, 0),
    [periodExpenses]
  );

  const realFreeProfit = grossProfit - totalExpenses;

  const globalDebtSales = useMemo(() => sales.filter((s) => s.balanceDue > 0), [sales]);
  const totalDebt = useMemo(
    () => globalDebtSales.reduce((acc, s) => acc + s.balanceDue, 0),
    [globalDebtSales]
  );

  const pendingOrders = useMemo(
    () => sales.filter((s) => s.status === 'pendiente'),
    [sales]
  );

  const categoryRows = useMemo(() => {
    const cats: SaleCategory[] = ['zapatillas', 'relojes', 'accesorios'];
    return cats.map((cat) => {
      const items = periodSales.filter((s) => s.category === cat);
      const revenue = items.reduce((a, s) => a + s.salePrice, 0);
      const costs = items.reduce((a, s) => a + s.costPrice + s.extraCostTotal, 0);
      const profit = items.reduce((a, s) => a + s.netProfit, 0);
      const margin = revenue > 0 ? (profit / revenue) * 100 : 0;
      return {
        category: cat,
        label: SALE_CATEGORY_LABELS[cat],
        count: items.length,
        revenue,
        costs,
        profit,
        margin,
      };
    });
  }, [periodSales]);

  const topDebtors = useMemo(() => {
    const map = new Map<string, { name: string; phone: string; total: number; items: Sale[] }>();
    for (const s of globalDebtSales) {
      const key = s.clientId || s.clientName.toLowerCase();
      const prev = map.get(key) || { name: s.clientName, phone: s.clientPhone, total: 0, items: [] };
      prev.total += s.balanceDue;
      prev.items.push(s);
      if (!prev.phone && s.clientPhone) prev.phone = s.clientPhone;
      map.set(key, prev);
    }
    return Array.from(map.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [globalDebtSales]);

  return (
    <div className="space-y-6">
      {/* Period filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-zinc-200/70 rounded-lg">
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onPeriodChange(opt.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                period === opt.id
                  ? 'bg-zinc-950 text-white shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {period === 'mes_especifico' && (
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => onMonthChange(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-zinc-300 rounded-lg text-zinc-950 focus:border-violet-600 focus:outline-none"
          />
        )}
      </div>

      {/* KPI Strip — 4 flat single-elevation cells */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-zinc-200 rounded-xl p-5">
          <p className="text-xs font-medium text-zinc-500">Total vendido</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-zinc-950">
            {formatMoney(totalRevenue, cur)}
          </p>
          <p className="mt-1.5 text-xs text-zinc-500">
            {periodSales.length} {periodSales.length === 1 ? 'venta' : 'ventas'} en este periodo
          </p>
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl p-5">
          <p className="text-xs font-medium text-zinc-500">Ganancia libre real</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              realFreeProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {formatMoney(realFreeProfit, cur)}
          </p>
          <p className="mt-1.5 text-xs text-zinc-500 tabular-nums">
            Bruta {formatMoney(grossProfit, cur)} · Gastos {formatMoney(totalExpenses, cur)}
          </p>
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl p-5">
          <p className="text-xs font-medium text-zinc-500">Por cobrar (fiado)</p>
          <p
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              totalDebt > 0 ? 'text-amber-800' : 'text-zinc-950'
            }`}
          >
            {formatMoney(totalDebt, cur)}
          </p>
          <p className="mt-1.5 text-xs text-zinc-500">
            {globalDebtSales.length} {globalDebtSales.length === 1 ? 'venta' : 'ventas'} con saldo pendiente
          </p>
        </div>

        <div className="bg-white border border-zinc-200 rounded-xl p-5">
          <p className="text-xs font-medium text-zinc-500">Pedidos pendientes</p>
          <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-zinc-950">
            {pendingOrders.length}
          </p>
          <p className="mt-1.5 text-xs text-zinc-500">
            Encargos por entregar al cliente
          </p>
        </div>
      </div>

      {/* Category Comparison */}
      <section className="bg-white border border-zinc-200 rounded-xl p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
          <div>
            <h2 className="font-display text-base font-bold text-zinc-950">
              Comparativa por categoría
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Ingresos (negro) y ganancia neta (violeta) antes de gastos generales
            </p>
          </div>
          {sales.length === 0 && (
            <button
              type="button"
              onClick={onNewSale}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 hover:text-violet-900"
            >
              <Plus className="w-3.5 h-3.5" />
              Registrar primera venta
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryRows}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#52525b', fontSize: 12 }}
                  axisLine={{ stroke: '#d4d4d8' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#71717a', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                  tickFormatter={(v: number) =>
                    v >= 1000000
                      ? `${(v / 1000000).toFixed(1)}M`
                      : v >= 1000
                      ? `${Math.round(v / 1000)}k`
                      : String(v)
                  }
                />
                <Tooltip
                  cursor={{ fill: '#f4f4f5' }}
                  contentStyle={{
                    borderRadius: 8,
                    border: '1px solid #e4e4e7',
                    fontSize: 12,
                  }}
                  formatter={(value: unknown, name: unknown) => [
                    formatMoney(Number(value), cur),
                    name === 'revenue' ? 'Vendido' : 'Ganancia neta',
                  ]}
                />
                <Bar dataKey="revenue" name="revenue" fill="#09090b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="profit" name="profit" fill="#7c3aed" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="lg:col-span-7 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-xs text-zinc-500">
                  <th className="py-2.5 text-left font-semibold">Categoría</th>
                  <th className="py-2.5 text-right font-semibold">Pedidos</th>
                  <th className="py-2.5 text-right font-semibold">Vendido</th>
                  <th className="py-2.5 text-right font-semibold">Costos</th>
                  <th className="py-2.5 text-right font-semibold">Ganancia</th>
                  <th className="py-2.5 text-right font-semibold">Margen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {categoryRows.map((row) => (
                  <tr key={row.category} className="hover:bg-zinc-50">
                    <td className="py-3 font-medium text-zinc-950">{row.label}</td>
                    <td className="py-3 text-right font-mono tabular-nums text-zinc-700">
                      {row.count}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-zinc-950">
                      {formatMoney(row.revenue, cur)}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-zinc-600">
                      {formatMoney(row.costs, cur)}
                    </td>
                    <td
                      className={`py-3 text-right font-mono font-semibold tabular-nums ${
                        row.profit >= 0 ? 'text-violet-700' : 'text-red-700'
                      }`}
                    >
                      {formatMoney(row.profit, cur)}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums text-zinc-600">
                      {row.margin.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Bottom 2-column action queues */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pending orders */}
        <section className="bg-white border border-zinc-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-bold text-zinc-950">
              Pendientes por entregar
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('ventas')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-600 hover:text-zinc-950"
            >
              Ver ventas
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {pendingOrders.length === 0 ? (
            <p className="text-sm text-zinc-500 py-4">
              No hay pedidos pendientes por entregar en este momento.
            </p>
          ) : (
            <div className="divide-y divide-zinc-100">
              {pendingOrders.slice(0, 5).map((s) => (
                <div key={s.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-950 truncate">
                      {s.productName}
                    </p>
                    <p className="text-xs text-zinc-500 truncate">
                      {s.clientName} · {SALE_CATEGORY_LABELS[s.category]} · {formatDateShort(s.saleDate)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onMarkDelivered(s)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Entregar
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Top debtors */}
        <section className="bg-white border border-zinc-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-base font-bold text-zinc-950">
              Clientes con saldo (fiado)
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('fiados')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-600 hover:text-zinc-950"
            >
              Ver fiados
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {topDebtors.length === 0 ? (
            <p className="text-sm text-zinc-500 py-4">
              Excelente: ningún cliente tiene saldo pendiente.
            </p>
          ) : (
            <div className="divide-y divide-zinc-100">
              {topDebtors.map((d) => {
                const reminderUrl = buildWhatsAppUrl(
                  d.phone,
                  buildDebtReminderMessage(d.name, d.items, profile)
                );
                return (
                  <div key={d.name} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-zinc-950 truncate">{d.name}</p>
                      <p className="text-xs text-zinc-500">
                        {d.items.length} {d.items.length === 1 ? 'pedido' : 'pedidos'} · Saldo{' '}
                        <span className="font-mono font-semibold tabular-nums text-amber-800">
                          {formatMoney(d.total, cur)}
                        </span>
                      </p>
                    </div>
                    <a
                      href={reminderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Cobrar
                    </a>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
