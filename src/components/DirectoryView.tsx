import React, { useMemo, useState } from 'react';
import { MessageCircle, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { Client, CurrencyCode, Sale, Supplier, SupplierCategory } from '../types';
import { saveClient, saveSupplier } from '../lib/store';
import {
  buildWhatsAppUrl,
  formatDateShort,
  formatMoney,
  LIMITS,
  SALE_CATEGORY_LABELS,
  SUPPLIER_CATEGORY_LABELS,
} from '../lib/validation';

interface DirectoryViewProps {
  mode: 'clients' | 'suppliers';
  uid: string;
  currency: CurrencyCode;
  clients: Client[];
  suppliers: Supplier[];
  sales: Sale[];
  onDeleteClient: (c: Client) => void;
  onDeleteSupplier: (s: Supplier) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function DirectoryView({
  mode,
  uid,
  currency,
  clients,
  suppliers,
  sales,
  onDeleteClient,
  onDeleteSupplier,
  onNotify,
}: DirectoryViewProps) {
  const isClients = mode === 'clients';
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [shoeSize, setShoeSize] = useState('');
  const [supCategory, setSupCategory] = useState<SupplierCategory>('zapatillas');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.shoeSize.toLowerCase().includes(q)
    );
  }, [clients, search]);

  const filteredSuppliers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers.filter(
      (s) =>
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        SUPPLIER_CATEGORY_LABELS[s.category].toLowerCase().includes(q)
    );
  }, [suppliers, search]);

  const selectedSales = useMemo(() => {
    if (!selectedId) return [];
    if (isClients) {
      return sales.filter((s) => s.clientId === selectedId);
    }
    return sales.filter((s) => s.supplierId === selectedId);
  }, [selectedId, sales, isClients]);

  const openCreate = () => {
    setEditingId(undefined);
    setName('');
    setPhone('');
    setShoeSize('');
    setSupCategory('zapatillas');
    setNotes('');
    setError('');
    setModalOpen(true);
  };

  const openEditClient = (c: Client) => {
    setEditingId(c.id);
    setName(c.name);
    setPhone(c.phone);
    setShoeSize(c.shoeSize);
    setNotes(c.notes);
    setError('');
    setModalOpen(true);
  };

  const openEditSupplier = (s: Supplier) => {
    setEditingId(s.id);
    setName(s.name);
    setPhone(s.phone);
    setSupCategory(s.category);
    setNotes(s.notes);
    setError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('El nombre es obligatorio.');
      return;
    }
    setSaving(true);
    try {
      if (isClients) {
        await saveClient(uid, { name, phone, shoeSize, notes }, editingId);
        onNotify('success', editingId ? 'Cliente actualizado.' : 'Cliente agregado.');
      } else {
        await saveSupplier(uid, { name, phone, category: supCategory, notes }, editingId);
        onNotify('success', editingId ? 'Proveedor actualizado.' : 'Proveedor agregado.');
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.');
    } finally {
      setSaving(false);
    }
  };

  const items = isClients ? filteredClients : filteredSuppliers;
  const selectedItem = isClients
    ? clients.find((c) => c.id === selectedId)
    : suppliers.find((s) => s.id === selectedId);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-zinc-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -tranzinc-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isClients
                ? 'Buscar cliente por nombre, WhatsApp o talla...'
                : 'Buscar proveedor por nombre o categoría...'
            }
            className="w-full pl-9 pr-3 py-2 text-sm bg-zinc-50 border border-zinc-200 rounded-lg focus:bg-white focus:border-violet-600 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-lg whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          {isClients ? 'Nuevo cliente' : 'Nuevo proveedor'}
        </button>
      </div>

      {items.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center">
          <p className="font-display text-base font-bold text-zinc-950">
            {isClients ? 'No hay clientes para mostrar' : 'No hay proveedores para mostrar'}
          </p>
          <p className="text-sm text-zinc-500 mt-1.5 mb-5">
            {isClients
              ? 'Guarda los datos y talla habitual de tus clientes para consultar su historial y fiados.'
              : 'Registra a tus proveedores para saber quién surtió cada reloj, zapatilla o accesorio.'}
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-violet-700 rounded-lg hover:bg-violet-800"
          >
            <Plus className="w-4 h-4" />
            {isClients ? 'Agregar primer cliente' : 'Agregar primer proveedor'}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* List */}
          <div className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl divide-y divide-zinc-100 overflow-hidden">
            {isClients
              ? filteredClients.map((c) => {
                  const cSales = sales.filter((s) => s.clientId === c.id);
                  const totalBought = cSales.reduce((a, s) => a + s.salePrice, 0);
                  const totalDebt = cSales.reduce((a, s) => a + s.balanceDue, 0);
                  const isSel = selectedId === c.id;
                  return (
                    <div
                      key={c.id}
                      onClick={() => setSelectedId(c.id)}
                      className={`p-4 flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                        isSel ? 'bg-zinc-50' : 'hover:bg-zinc-50/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-zinc-950 truncate">{c.name}</p>
                        <p className="text-xs text-zinc-500 truncate mt-0.5">
                          {c.phone || 'Sin WhatsApp'}
                          {c.shoeSize ? ` · Talla ${c.shoeSize}` : ''}
                          {' · '}
                          {cSales.length} {cSales.length === 1 ? 'pedido' : 'pedidos'}
                        </p>
                      </div>
                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-right text-xs hidden sm:block">
                          <p className="font-mono font-semibold tabular-nums text-zinc-950">
                            {formatMoney(totalBought, currency)}
                          </p>
                          {totalDebt > 0 && (
                            <p className="font-mono font-semibold tabular-nums text-amber-800">
                              Debe {formatMoney(totalDebt, currency)}
                            </p>
                          )}
                        </div>
                        <div
                          className="flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => openEditClient(c)}
                            aria-label="Editar"
                            className="p-1.5 text-zinc-500 hover:text-zinc-950 hover:bg-zinc-200/70 rounded-md"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteClient(c)}
                            aria-label="Eliminar"
                            className="p-1.5 text-zinc-400 hover:text-red-700 hover:bg-red-50 rounded-md"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              : filteredSuppliers.map((sup) => {
                  const sSales = sales.filter((s) => s.supplierId === sup.id);
                  const totalCost = sSales.reduce((a, s) => a + s.costPrice, 0);
                  const isSel = selectedId === sup.id;
                  return (
                    <div
                      key={sup.id}
                      onClick={() => setSelectedId(sup.id)}
                      className={`p-4 flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                        isSel ? 'bg-zinc-50' : 'hover:bg-zinc-50/70'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-zinc-950 truncate">{sup.name}</p>
                        <p className="text-xs text-zinc-500 truncate mt-0.5">
                          {SUPPLIER_CATEGORY_LABELS[sup.category]} · {sup.phone || 'Sin contacto'} ·{' '}
                          {sSales.length} {sSales.length === 1 ? 'encargo' : 'encargos'}
                        </p>
                      </div>
                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-right text-xs hidden sm:block">
                          <p className="text-zinc-400">Comprado</p>
                          <p className="font-mono font-semibold tabular-nums text-zinc-950">
                            {formatMoney(totalCost, currency)}
                          </p>
                        </div>
                        <div
                          className="flex items-center gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => openEditSupplier(sup)}
                            aria-label="Editar"
                            className="p-1.5 text-zinc-500 hover:text-zinc-950 hover:bg-zinc-200/70 rounded-md"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSupplier(sup)}
                            aria-label="Eliminar"
                            className="p-1.5 text-zinc-400 hover:text-red-700 hover:bg-red-50 rounded-md"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
          </div>

          {/* Detail panel */}
          <div className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl p-5">
            {!selectedItem ? (
              <p className="text-sm text-zinc-500 py-8 text-center">
                Selecciona {isClients ? 'un cliente' : 'un proveedor'} para ver su información y
                historial de encargos.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-zinc-950">
                      {selectedItem.name}
                    </h3>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {selectedItem.phone || 'Sin WhatsApp registrado'}
                      {isClients && (selectedItem as Client).shoeSize
                        ? ` · Talla habitual: ${(selectedItem as Client).shoeSize}`
                        : ''}
                      {!isClients
                        ? ` · ${SUPPLIER_CATEGORY_LABELS[(selectedItem as Supplier).category]}`
                        : ''}
                    </p>
                  </div>
                  {selectedItem.phone && (
                    <a
                      href={buildWhatsAppUrl(selectedItem.phone, `Hola ${selectedItem.name}, `)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-lg whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      WhatsApp
                    </a>
                  )}
                </div>

                {selectedItem.notes && (
                  <p className="text-xs text-zinc-600 bg-zinc-50 border border-zinc-100 rounded-lg p-3 leading-relaxed">
                    {selectedItem.notes}
                  </p>
                )}

                <div className="pt-3 border-t border-zinc-100">
                  <h4 className="text-xs font-semibold text-zinc-700 mb-3">
                    {isClients ? 'Historial de pedidos' : 'Pedidos surtidos'} ({selectedSales.length})
                  </h4>
                  {selectedSales.length === 0 ? (
                    <p className="text-xs text-zinc-500">Aún no hay pedidos vinculados.</p>
                  ) : (
                    <div className="divide-y divide-zinc-100 max-h-80 overflow-y-auto">
                      {selectedSales.map((s) => (
                        <div key={s.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                          <div className="min-w-0">
                            <p className="font-semibold text-zinc-950 truncate">{s.productName}</p>
                            <p className="text-zinc-500">
                              {formatDateShort(s.saleDate)} · {SALE_CATEGORY_LABELS[s.category]} ·{' '}
                              {s.status === 'entregado' ? 'Entregado' : 'Pendiente'}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono font-semibold tabular-nums text-zinc-950">
                              {formatMoney(isClients ? s.salePrice : s.costPrice, currency)}
                            </p>
                            {isClients && s.balanceDue > 0 && (
                              <p className="font-mono tabular-nums text-amber-800">
                                Saldo {formatMoney(s.balanceDue, currency)}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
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
                {editingId
                  ? isClients
                    ? 'Editar cliente'
                    : 'Editar proveedor'
                  : isClients
                  ? 'Nuevo cliente'
                  : 'Nuevo proveedor'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-zinc-400 hover:text-zinc-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-4">
              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {error}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Nombre</label>
                <input
                  type="text"
                  required
                  maxLength={LIMITS.name}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:border-violet-600 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    WhatsApp / teléfono
                  </label>
                  <input
                    type="tel"
                    maxLength={LIMITS.phone}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Ej. 3001234567"
                    className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:border-violet-600 focus:outline-none"
                  />
                </div>
                {isClients ? (
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Talla habitual
                    </label>
                    <input
                      type="text"
                      maxLength={LIMITS.shoeSize}
                      value={shoeSize}
                      onChange={(e) => setShoeSize(e.target.value)}
                      placeholder="Ej. 41"
                      className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:border-violet-600 focus:outline-none"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Categoría principal
                    </label>
                    <select
                      value={supCategory}
                      onChange={(e) => setSupCategory(e.target.value as SupplierCategory)}
                      className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:border-violet-600 focus:outline-none"
                    >
                      {(Object.keys(SUPPLIER_CATEGORY_LABELS) as SupplierCategory[]).map((cat) => (
                        <option key={cat} value={cat}>
                          {SUPPLIER_CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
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
