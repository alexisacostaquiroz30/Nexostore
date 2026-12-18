import React, { useMemo, useState } from 'react';
import {
  Download,
  Pencil,
  Plus,
  Receipt,
  Search,
  Trash2,
  Wallet,
} from 'lucide-react';
import { CurrencyCode, Sale, SaleCategory, SaleStatus } from '../types';
import {
  exportSalesCsv,
  formatDateShort,
  formatMoney,
  SALE_CATEGORY_LABELS,
} from '../lib/validation';

interface SalesViewProps {
  sales: Sale[];
  currency: CurrencyCode;
  loading: boolean;
  onNewSale: () => void;
  onEditSale: (sale: Sale) => void;
  onDeleteSale: (sale: Sale) => void;
  onToggleStatus: (sale: Sale) => void;
  onOpenPayments: (sale: Sale) => void;
  onOpenReceipt: (sale: Sale) => void;
}

export function SalesView({
  sales,
  currency,
  loading,
  onNewSale,
  onEditSale,
  onDeleteSale,
  onToggleStatus,
  onOpenPayments,
  onOpenReceipt,
}: SalesViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | SaleStatus>('todos');
  const [categoryFilter, setCategoryFilter] = useState<'todas' | SaleCategory>('todas');
  const [payFilter, setPayFilter] = useState<'todos' | 'pagado' | 'saldo'>('todos');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((s) => {
      if (statusFilter !== 'todos' && s.status !== statusFilter) return false;
      if (categoryFilter !== 'todas' && s.category !== categoryFilter) return false;
      if (payFilter === 'pagado' && s.balanceDue > 0) return false;
      if (payFilter === 'saldo' && s.balanceDue <= 0) return false;
      if (!q) return true;
      return (
        s.productName.toLowerCase().includes(q) ||
        s.clientName.toLowerCase().includes(q) ||
        s.details.toLowerCase().includes(q) ||
        s.supplierName.toLowerCase().includes(q)
      );
    });
  }, [sales, search, statusFilter, categoryFilter, payFilter]);

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, s) => ({
        revenue: acc.revenue + s.salePrice,
        profit: acc.profit + s.netProfit,
        balance: acc.balance + s.balanceDue,
      }),
      { revenue: 0, profit: 0, balance: 0 }
    );
  }, [filtered]);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-zinc-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -tranzinc-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por producto, cliente, talla o proveedor..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-zinc-50 border border-zinc-200 rounded-lg text-zinc-950 placeholder:text-zinc-400 focus:bg-white focus:border-violet-600 focus:outline-none"
            />
          </div>

          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => exportSalesCsv(filtered)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-zinc-800 bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 disabled:opacity-40 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Exportar CSV
          </button>

          <button
            type="button"
            onClick={onNewSale}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-violet-700 rounded-lg hover:bg-violet-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Nueva venta
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <div className="flex items-center gap-1 p-0.5 bg-zinc-100 rounded-lg">
            {(['todos', 'pendiente', 'entregado'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === st ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600'
                }`}
              >
                {st === 'todos' ? 'Todos' : st === 'pendiente' ? 'Pendiente' : 'Entregado'}
              </button>
            ))}
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'todas' | SaleCategory)}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-zinc-200 rounded-lg text-zinc-700 focus:border-violet-600 focus:outline-none"
          >
            <option value="todas">Todas las categorías</option>
            <option value="zapatillas">Zapatillas</option>
            <option value="relojes">Relojes</option>
            <option value="accesorios">Accesorios</option>
          </select>

          <select
            value={payFilter}
            onChange={(e) => setPayFilter(e.target.value as 'todos' | 'pagado' | 'saldo')}
            className="px-3 py-1.5 text-xs font-medium bg-white border border-zinc-200 rounded-lg text-zinc-700 focus:border-violet-600 focus:outline-none"
          >
            <option value="todos">Todos los pagos</option>
            <option value="pagado">Pagado total</option>
            <option value="saldo">Con saldo (fiado)</option>
          </select>

          <div className="ml-auto hidden sm:flex items-center gap-4 text-xs text-zinc-500">
            <span>
              {filtered.length} {filtered.length === 1 ? 'registro' : 'registros'}
            </span>
            <span>
              Vendido:{' '}
              <strong className="font-mono tabular-nums text-zinc-950">
                {formatMoney(totals.revenue, currency)}
              </strong>
            </span>
            <span>
              Ganancia:{' '}
              <strong
                className={`font-mono tabular-nums ${
                  totals.profit >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {formatMoney(totals.profit, currency)}
              </strong>
            </span>
            {totals.balance > 0 && (
              <span>
                Saldo:{' '}
                <strong className="font-mono tabular-nums text-amber-800">
                  {formatMoney(totals.balance, currency)}
                </strong>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Table / Cards */}
      {loading ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-3">
          <div className="h-10 bg-zinc-100 rounded animate-pulse" />
          <div className="h-10 bg-zinc-100 rounded animate-pulse" />
          <div className="h-10 bg-zinc-100 rounded animate-pulse" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center">
          <p className="font-display text-base font-bold text-zinc-950">
            {sales.length === 0
              ? 'Todavía no hay ventas registradas'
              : 'No se encontraron ventas con estos filtros'}
          </p>
          <p className="text-sm text-zinc-500 mt-1.5 mb-5">
            {sales.length === 0
              ? 'Registra tu primer encargo para calcular automáticamente la ganancia real y llevar control de abonos.'
              : 'Prueba limpiando la búsqueda o cambiando los filtros.'}
          </p>
          {sales.length === 0 && (
            <button
              type="button"
              onClick={onNewSale}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-white bg-violet-700 rounded-lg hover:bg-violet-800 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Registrar primera venta
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden lg:block bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                    <th className="px-4 py-3 text-left font-semibold">Fecha</th>
                    <th className="px-4 py-3 text-left font-semibold">Producto</th>
                    <th className="px-4 py-3 text-left font-semibold">Cliente</th>
                    <th className="px-4 py-3 text-right font-semibold">Costo</th>
                    <th className="px-4 py-3 text-right font-semibold">Venta</th>
                    <th className="px-4 py-3 text-right font-semibold">Ganancia</th>
                    <th className="px-4 py-3 text-right font-semibold">Saldo</th>
                    <th className="px-4 py-3 text-left font-semibold">Estado</th>
                    <th className="px-4 py-3 text-right font-semibold">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {filtered.map((s) => (
                    <tr key={s.id} className="hover:bg-zinc-50/80 transition-colors">
                      <td className="px-4 py-3 text-xs text-zinc-500 whitespace-nowrap">
                        {formatDateShort(s.saleDate)}
                      </td>
                      <td className="px-4 py-3 max-w-[240px]">
                        <p className="font-semibold text-zinc-950 truncate">{s.productName}</p>
                        <p className="text-xs text-zinc-500 truncate">
                          {SALE_CATEGORY_LABELS[s.category]}
                          {s.details ? ` · ${s.details}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3 max-w-[180px]">
                        <p className="font-medium text-zinc-800 truncate">{s.clientName}</p>
                        {s.supplierName && (
                          <p className="text-xs text-zinc-400 truncate">Prov: {s.supplierName}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-zinc-600 whitespace-nowrap">
                        {formatMoney(s.costPrice + s.extraCostTotal, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-zinc-950 whitespace-nowrap">
                        {formatMoney(s.salePrice, currency)}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          s.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {formatMoney(s.netProfit, currency)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {s.balanceDue > 0 ? (
                          <span className="font-semibold text-amber-800">
                            {formatMoney(s.balanceDue, currency)}
                          </span>
                        ) : (
                          <span className="text-xs text-zinc-400">Pagado</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onToggleStatus(s)}
                          title="Cambiar estado"
                          className={`text-xs font-semibold px-2.5 py-1 rounded-md border transition-colors ${
                            s.status === 'entregado'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                          }`}
                        >
                          {s.status === 'entregado' ? 'Entregado' : 'Pendiente'}
                        </button>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenPayments(s)}
                            title="Abonos y pagos"
                            className="p-1.5 text-zinc-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-md transition-colors"
                          >
                            <Wallet className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(s)}
                            title="Comprobante WhatsApp"
                            className="p-1.5 text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 rounded-md transition-colors"
                          >
                            <Receipt className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditSale(s)}
                            title="Editar"
                            className="p-1.5 text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 rounded-md transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSale(s)}
                            title="Eliminar"
                            className="p-1.5 text-zinc-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile cards */}
          <div className="lg:hidden space-y-3">
            {filtered.map((s) => (
              <div key={s.id} className="bg-white border border-zinc-200 rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-zinc-950 truncate">{s.productName}</p>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {s.clientName} · {SALE_CATEGORY_LABELS[s.category]} · {formatDateShort(s.saleDate)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleStatus(s)}
                    className={`text-xs font-semibold px-2.5 py-1 rounded-md border whitespace-nowrap shrink-0 ${
                      s.status === 'entregado'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {s.status === 'entregado' ? 'Entregado' : 'Pendiente'}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-100 text-xs">
                  <div>
                    <p className="text-zinc-400">Venta</p>
                    <p className="font-mono font-semibold tabular-nums text-zinc-950">
                      {formatMoney(s.salePrice, currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-zinc-400">Ganancia</p>
                    <p
                      className={`font-mono font-semibold tabular-nums ${
                        s.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {formatMoney(s.netProfit, currency)}
                    </p>
                  </div>
                  <div>
                    <p className="text-zinc-400">Saldo</p>
                    <p
                      className={`font-mono font-semibold tabular-nums ${
                        s.balanceDue > 0 ? 'text-amber-800' : 'text-zinc-500'
                      }`}
                    >
                      {s.balanceDue > 0 ? formatMoney(s.balanceDue, currency) : 'Pagado'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-zinc-100">
                  <button
                    type="button"
                    onClick={() => onOpenPayments(s)}
                    className="flex-1 py-1.5 px-2 text-xs font-semibold text-emerald-800 bg-emerald-50 rounded-lg"
                  >
                    Abonos
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenReceipt(s)}
                    className="flex-1 py-1.5 px-2 text-xs font-semibold text-zinc-800 bg-zinc-100 rounded-lg"
                  >
                    Recibo
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditSale(s)}
                    aria-label="Editar"
                    className="p-1.5 text-zinc-600 hover:bg-zinc-100 rounded-lg"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSale(s)}
                    aria-label="Eliminar"
                    className="p-1.5 text-zinc-400 hover:text-red-700 hover:bg-red-50 rounded-lg"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
