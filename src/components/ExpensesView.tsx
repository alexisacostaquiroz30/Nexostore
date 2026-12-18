import React, { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Trash2, X } from 'lucide-react';
import { CurrencyCode, Expense, ExpenseCategory } from '../types';
import { saveExpense } from '../lib/store';
import {
  EXPENSE_CATEGORY_LABELS,
  exportExpensesCsv,
  formatDateShort,
  formatMoney,
  getCurrentMonthISO,
  getTodayISO,
  LIMITS,
  parseMoneyInput,
  roundMoney,
} from '../lib/validation';

interface ExpensesViewProps {
  uid: string;
  expenses: Expense[];
  currency: CurrencyCode;
  loading: boolean;
  onDeleteExpense: (expense: Expense) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function ExpensesView({
  uid,
  expenses,
  currency,
  loading,
  onDeleteExpense,
  onNotify,
}: ExpensesViewProps) {
  const [monthFilter, setMonthFilter] = useState(getCurrentMonthISO());
  const [showAll, setShowAll] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [expenseDate, setExpenseDate] = useState(getTodayISO());
  const [concept, setConcept] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('publicidad');
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const filtered = useMemo(() => {
    if (showAll) return expenses;
    return expenses.filter((e) => e.expenseDate.slice(0, 7) === monthFilter);
  }, [expenses, monthFilter, showAll]);

  const totalFiltered = useMemo(
    () => filtered.reduce((acc, e) => acc + e.amount, 0),
    [filtered]
  );

  const openCreate = () => {
    setEditing(null);
    setExpenseDate(getTodayISO());
    setConcept('');
    setCategory('publicidad');
    setAmount('');
    setNotes('');
    setError('');
    setModalOpen(true);
  };

  const openEdit = (e: Expense) => {
    setEditing(e);
    setExpenseDate(e.expenseDate);
    setConcept(e.concept);
    setCategory(e.category);
    setAmount(String(e.amount));
    setNotes(e.notes);
    setError('');
    setModalOpen(true);
  };

  const handleSubmit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setError('');
    const numAmount = roundMoney(parseMoneyInput(amount), currency);
    if (!concept.trim()) {
      setError('Escribe el concepto del gasto.');
      return;
    }
    if (numAmount <= 0) {
      setError('El monto debe ser mayor a 0.');
      return;
    }
    setSaving(true);
    try {
      await saveExpense(
        uid,
        { expenseDate, concept, category, amount: numAmount, notes },
        currency,
        editing?.id
      );
      setModalOpen(false);
      onNotify('success', editing ? 'Gasto actualizado.' : 'Gasto registrado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el gasto.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-zinc-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-zinc-500">
            {showAll ? 'Gastos totales registrados' : `Gastos del mes (${monthFilter})`}
          </p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-zinc-950">
            {formatMoney(totalFiltered, currency)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!showAll && (
            <input
              type="month"
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-white border border-zinc-300 rounded-lg focus:border-violet-600 focus:outline-none"
            />
          )}
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="px-3 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap"
          >
            {showAll ? 'Ver por mes' : 'Ver todo'}
          </button>
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => exportExpensesCsv(filtered)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-zinc-800 bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            CSV
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-lg whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Registrar gasto
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-3">
          <div className="h-10 bg-zinc-100 rounded animate-pulse" />
          <div className="h-10 bg-zinc-100 rounded animate-pulse" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center">
          <p className="font-display text-base font-bold text-zinc-950">
            Sin gastos registrados en este periodo
          </p>
          <p className="text-sm text-zinc-500 mt-1.5 mb-5">
            Anota publicidad en redes, bolsas, transporte u otros gastos para conocer tu ganancia
            libre real.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-violet-700 rounded-lg hover:bg-violet-800"
          >
            <Plus className="w-4 h-4" />
            Registrar primer gasto
          </button>
        </div>
      ) : (
        <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                  <th className="px-4 py-3 text-left font-semibold">Fecha</th>
                  <th className="px-4 py-3 text-left font-semibold">Concepto</th>
                  <th className="px-4 py-3 text-left font-semibold">Categoría</th>
                  <th className="px-4 py-3 text-right font-semibold">Monto</th>
                  <th className="px-4 py-3 text-right font-semibold">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filtered.map((e) => (
                  <tr key={e.id} className="hover:bg-zinc-50/80">
                    <td className="px-4 py-3 text-xs text-zinc-500 whitespace-nowrap">
                      {formatDateShort(e.expenseDate)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-zinc-950">{e.concept}</p>
                      {e.notes && <p className="text-xs text-zinc-500 truncate max-w-md">{e.notes}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-600 whitespace-nowrap">
                      {EXPENSE_CATEGORY_LABELS[e.category]}
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-zinc-950 whitespace-nowrap">
                      {formatMoney(e.amount, currency)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(e)}
                          title="Editar"
                          className="p-1.5 text-zinc-500 hover:text-zinc-950 hover:bg-zinc-100 rounded-md"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(e)}
                          title="Eliminar"
                          className="p-1.5 text-zinc-400 hover:text-red-700 hover:bg-red-50 rounded-md"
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
      )}

      {/* Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200">
              <h3 className="font-display text-base font-bold text-zinc-950">
                {editing ? 'Editar gasto' : 'Registrar gasto operativo'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-zinc-400 hover:text-zinc-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Fecha</label>
                  <input
                    type="date"
                    required
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:border-violet-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Categoría</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                    className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:border-violet-600 focus:outline-none"
                  >
                    {(Object.keys(EXPENSE_CATEGORY_LABELS) as ExpenseCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {EXPENSE_CATEGORY_LABELS[cat]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Concepto</label>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.concept}
                  value={concept}
                  onChange={(e) => setConcept(e.target.value)}
                  placeholder="Ej. Pauta Instagram, bolsas de entrega..."
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:border-violet-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Monto ({currency})
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0"
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-zinc-300 rounded-lg focus:border-violet-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Notas (opcional)
                </label>
                <textarea
                  rows={2}
                  maxLength={LIMITS.notes}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:border-violet-600 focus:outline-none resize-none"
                />
              </div>
              <div className="flex justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-zinc-700 bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-violet-700 rounded-lg hover:bg-violet-800 disabled:opacity-50"
                >
                  {saving ? 'Guardando...' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
