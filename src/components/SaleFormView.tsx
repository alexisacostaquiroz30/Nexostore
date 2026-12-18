import React, { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import {
  Client,
  CurrencyCode,
  PaymentMethod,
  Sale,
  SaleCategory,
  SaleStatus,
  Supplier,
} from '../types';
import {
  createSaleWithInitialPayment,
  SaleInput,
  saveClient,
  saveSupplier,
  updateSale,
} from '../lib/store';
import {
  formatMoney,
  getTodayISO,
  LIMITS,
  parseMoneyInput,
  PAYMENT_METHOD_LABELS,
  roundMoney,
  roundSignedMoney,
  SALE_CATEGORY_LABELS,
} from '../lib/validation';

interface SaleFormViewProps {
  uid: string;
  currency: CurrencyCode;
  clients: Client[];
  suppliers: Supplier[];
  editingSale: Sale | null;
  onCancel: () => void;
  onSaved: (message: string) => void;
}

type InitialPayMode = 'contado' | 'anticipo' | 'fiado';

export function SaleFormView({
  uid,
  currency,
  clients,
  suppliers,
  editingSale,
  onCancel,
  onSaved,
}: SaleFormViewProps) {
  const [saleDate, setSaleDate] = useState(getTodayISO());
  const [category, setCategory] = useState<SaleCategory>('zapatillas');
  const [productName, setProductName] = useState('');
  const [details, setDetails] = useState('');

  const [clientMode, setClientMode] = useState<'existing' | 'new'>('new');
  const [clientId, setClientId] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientShoeSize, setClientShoeSize] = useState('');

  const [supplierMode, setSupplierMode] = useState<'none' | 'existing' | 'new'>('none');
  const [supplierId, setSupplierId] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [supplierPhone, setSupplierPhone] = useState('');

  const [costPrice, setCostPrice] = useState('');
  const [salePrice, setSalePrice] = useState('');

  const [status, setStatus] = useState<SaleStatus>('pendiente');
  const [payMode, setPayMode] = useState<InitialPayMode>('contado');
  const [initialPaid, setInitialPaid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('nequi');
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setError('');
    if (editingSale) {
      setSaleDate(editingSale.saleDate);
      setCategory(editingSale.category);
      setProductName(editingSale.productName);
      setDetails(editingSale.details);
      if (editingSale.clientId) {
        setClientMode('existing');
        setClientId(editingSale.clientId);
      } else {
        setClientMode('new');
        setClientId('');
      }
      setClientName(editingSale.clientName);
      setClientPhone(editingSale.clientPhone);
      setClientShoeSize('');
      if (editingSale.supplierId) {
        setSupplierMode('existing');
        setSupplierId(editingSale.supplierId);
        setSupplierName(editingSale.supplierName);
      } else {
        setSupplierMode('none');
        setSupplierId('');
        setSupplierName('');
      }
      setSupplierPhone('');
      setCostPrice(editingSale.costPrice ? String(editingSale.costPrice) : '');
      setSalePrice(editingSale.salePrice ? String(editingSale.salePrice) : '');
      setStatus(editingSale.status);
      setPaymentMethod(editingSale.paymentMethod);
      setNotes(editingSale.notes);
      setPayMode(
        editingSale.balanceDue === 0
          ? 'contado'
          : editingSale.amountPaid > 0
          ? 'anticipo'
          : 'fiado'
      );
      setInitialPaid(editingSale.amountPaid ? String(editingSale.amountPaid) : '');
    } else {
      setSaleDate(getTodayISO());
      setCategory('zapatillas');
      setProductName('');
      setDetails('');
      setClientMode(clients.length > 0 ? 'existing' : 'new');
      setClientId(clients[0]?.id ?? '');
      setClientName(clients[0]?.name ?? '');
      setClientPhone(clients[0]?.phone ?? '');
      setClientShoeSize('');
      setSupplierMode('none');
      setSupplierId('');
      setSupplierName('');
      setSupplierPhone('');
      setCostPrice('');
      setSalePrice('');
      setStatus('pendiente');
      setPayMode('contado');
      setInitialPaid('');
      setPaymentMethod('nequi');
      setNotes('');
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [editingSale]); // eslint-disable-line react-hooks/exhaustive-deps

  const numCost = roundMoney(parseMoneyInput(costPrice), currency);
  const numSale = roundMoney(parseMoneyInput(salePrice), currency);
  const netProfit = roundSignedMoney(numSale - numCost, currency);
  const marginPct = numSale > 0 ? ((netProfit / numSale) * 100).toFixed(1) : '0.0';

  const previewAmountPaid = editingSale
    ? Math.min(editingSale.amountPaid, numSale)
    : payMode === 'contado'
    ? numSale
    : payMode === 'fiado'
    ? 0
    : Math.min(roundMoney(parseMoneyInput(initialPaid), currency), numSale);
  const previewBalance = roundMoney(Math.max(0, numSale - previewAmountPaid), currency);

  const handleSelectClient = (id: string) => {
    setClientId(id);
    const found = clients.find((c) => c.id === id);
    if (found) {
      setClientName(found.name);
      setClientPhone(found.phone);
    }
  };

  const handleSelectSupplier = (id: string) => {
    setSupplierId(id);
    const found = suppliers.find((s) => s.id === id);
    if (found) {
      setSupplierName(found.name);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!productName.trim()) {
      setError('Escribe el nombre o referencia del producto.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (numSale <= 0) {
      setError('El precio de venta debe ser mayor a 0.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    let resolvedClientId = '';
    let resolvedClientName = '';
    let resolvedClientPhone = '';

    if (clientMode === 'existing') {
      const found = clients.find((c) => c.id === clientId);
      if (!found) {
        setError('Selecciona un cliente o cambia a "Cliente nuevo".');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      resolvedClientId = found.id;
      resolvedClientName = found.name;
      resolvedClientPhone = found.phone;
    } else {
      if (!clientName.trim()) {
        setError('Escribe el nombre del cliente.');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      resolvedClientName = clientName.trim();
      resolvedClientPhone = clientPhone.trim();
    }

    if (!editingSale && payMode === 'anticipo') {
      const rawInit = roundMoney(parseMoneyInput(initialPaid), currency);
      if (rawInit <= 0 || rawInit >= numSale) {
        setError('El anticipo debe ser mayor a 0 y menor al precio de venta.');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
    }

    if (editingSale && numSale < editingSale.amountPaid) {
      setError(
        `El precio de venta no puede ser menor a lo ya pagado (${formatMoney(
          editingSale.amountPaid,
          currency
        )}). Ajusta los abonos primero.`
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setSaving(true);
    try {
      if (clientMode === 'new' && !editingSale) {
        const createdClient = await saveClient(uid, {
          name: resolvedClientName,
          phone: resolvedClientPhone,
          shoeSize: clientShoeSize,
          notes: '',
        });
        resolvedClientId = createdClient.id;
      } else if (clientMode === 'new' && editingSale && editingSale.clientId) {
        resolvedClientId = editingSale.clientId;
      }

      let resolvedSupplierId = '';
      let resolvedSupplierName = '';
      if (supplierMode === 'existing' && supplierId) {
        const foundSup = suppliers.find((s) => s.id === supplierId);
        if (foundSup) {
          resolvedSupplierId = foundSup.id;
          resolvedSupplierName = foundSup.name;
        }
      } else if (supplierMode === 'new' && supplierName.trim()) {
        const createdSup = await saveSupplier(uid, {
          name: supplierName.trim(),
          phone: supplierPhone.trim(),
          category,
          notes: '',
        });
        resolvedSupplierId = createdSup.id;
        resolvedSupplierName = createdSup.name;
      }

      const payload: SaleInput = {
        saleDate,
        category,
        productName,
        details,
        clientId: resolvedClientId,
        clientName: resolvedClientName,
        clientPhone: resolvedClientPhone,
        supplierId: resolvedSupplierId,
        supplierName: resolvedSupplierName,
        costPrice: numCost,
        shippingCost: 0,
        packagingCost: 0,
        commissionCost: 0,
        salePrice: numSale,
        status,
        isCredit: editingSale
          ? editingSale.isCredit || previewBalance > 0
          : payMode !== 'contado',
        amountPaid: previewAmountPaid,
        paymentMethod,
        notes,
      };

      if (editingSale) {
        await updateSale(editingSale.id, payload, currency);
        onSaved('Venta actualizada correctamente.');
      } else {
        await createSaleWithInitialPayment(uid, payload, currency);
        onSaved('Venta registrada correctamente.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la venta.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Top Back Bar */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-zinc-700 bg-white border border-zinc-200 rounded-lg hover:bg-zinc-100 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Volver
        </button>
        <p className="text-xs text-zinc-500 hidden sm:block">
          Pedido por encargo · cálculo automático de ganancia neta
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Card 1: Producto y estado */}
        <section className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-bold text-zinc-950">Producto y estado</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Define qué pidió el cliente y si ya fue entregado.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">Categoría</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SaleCategory)}
                className="w-full px-3.5 py-3 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-950 focus:border-violet-600 focus:outline-none"
              >
                {(Object.keys(SALE_CATEGORY_LABELS) as SaleCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {SALE_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">Fecha</label>
              <input
                type="date"
                required
                value={saleDate}
                onChange={(e) => setSaleDate(e.target.value)}
                className="w-full px-3.5 py-3 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-950 focus:border-violet-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">Estado</label>
              <div className="flex p-1 bg-zinc-100 rounded-lg h-[46px]">
                <button
                  type="button"
                  onClick={() => setStatus('pendiente')}
                  className={`flex-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    status === 'pendiente'
                      ? 'bg-white text-amber-800 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  Pendiente
                </button>
                <button
                  type="button"
                  onClick={() => setStatus('entregado')}
                  className={`flex-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    status === 'entregado'
                      ? 'bg-white text-emerald-800 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-950'
                  }`}
                >
                  Entregado
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Producto / referencia
              </label>
              <input
                type="text"
                required
                maxLength={LIMITS.productName}
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="Ej. Nike Dunk Low Panda"
                className="w-full px-3.5 py-3 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-950 placeholder:text-zinc-400 focus:border-violet-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Talla, color o detalle (opcional)
              </label>
              <input
                type="text"
                maxLength={LIMITS.details}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Ej. Talla 41 · Blanco/Negro"
                className="w-full px-3.5 py-3 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-950 placeholder:text-zinc-400 focus:border-violet-600 focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* Card 2: Cliente y Proveedor */}
        <section className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-zinc-950">Cliente</h2>
              <div className="flex items-center gap-1 p-0.5 bg-zinc-100 rounded-lg">
                <button
                  type="button"
                  disabled={clients.length === 0}
                  onClick={() => setClientMode('existing')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors disabled:opacity-40 ${
                    clientMode === 'existing'
                      ? 'bg-white text-zinc-950 shadow-xs'
                      : 'text-zinc-600'
                  }`}
                >
                  Existente
                </button>
                <button
                  type="button"
                  onClick={() => setClientMode('new')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    clientMode === 'new' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600'
                  }`}
                >
                  Cliente nuevo
                </button>
              </div>
            </div>

            {clientMode === 'existing' && clients.length > 0 ? (
              <select
                value={clientId}
                onChange={(e) => handleSelectClient(e.target.value)}
                className="w-full px-3.5 py-3 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-950 focus:border-violet-600 focus:outline-none"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.phone ? `· ${c.phone}` : ''}
                  </option>
                ))}
              </select>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  maxLength={LIMITS.name}
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Nombre del cliente"
                  className="px-3.5 py-3 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-950 placeholder:text-zinc-400 focus:border-violet-600 focus:outline-none"
                />
                <input
                  type="tel"
                  maxLength={LIMITS.phone}
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  placeholder="WhatsApp (ej. 3001234567)"
                  className="px-3.5 py-3 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-950 placeholder:text-zinc-400 focus:border-violet-600 focus:outline-none"
                />
                {!editingSale && (
                  <input
                    type="text"
                    maxLength={LIMITS.shoeSize}
                    value={clientShoeSize}
                    onChange={(e) => setClientShoeSize(e.target.value)}
                    placeholder="Talla habitual (opcional)"
                    className="px-3.5 py-3 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-950 placeholder:text-zinc-400 focus:border-violet-600 focus:outline-none"
                  />
                )}
              </div>
            )}
          </div>

          <div className="pt-5 border-t border-zinc-100 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-zinc-900">Proveedor (opcional)</span>
              <div className="flex items-center gap-1 p-0.5 bg-zinc-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setSupplierMode('none')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    supplierMode === 'none' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600'
                  }`}
                >
                  Ninguno
                </button>
                <button
                  type="button"
                  disabled={suppliers.length === 0}
                  onClick={() => setSupplierMode('existing')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors disabled:opacity-40 ${
                    supplierMode === 'existing'
                      ? 'bg-white text-zinc-950 shadow-xs'
                      : 'text-zinc-600'
                  }`}
                >
                  Existente
                </button>
                <button
                  type="button"
                  onClick={() => setSupplierMode('new')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    supplierMode === 'new' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600'
                  }`}
                >
                  Nuevo
                </button>
              </div>
            </div>

            {supplierMode === 'existing' && suppliers.length > 0 && (
              <select
                value={supplierId}
                onChange={(e) => handleSelectSupplier(e.target.value)}
                className="w-full px-3.5 py-3 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-950 focus:border-violet-600 focus:outline-none"
              >
                <option value="">Selecciona un proveedor...</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
            {supplierMode === 'new' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  maxLength={LIMITS.name}
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="Nombre del proveedor"
                  className="px-3.5 py-3 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-950 placeholder:text-zinc-400 focus:border-violet-600 focus:outline-none"
                />
                <input
                  type="tel"
                  maxLength={LIMITS.phone}
                  value={supplierPhone}
                  onChange={(e) => setSupplierPhone(e.target.value)}
                  placeholder="WhatsApp / teléfono"
                  className="px-3.5 py-3 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-950 placeholder:text-zinc-400 focus:border-violet-600 focus:outline-none"
                />
              </div>
            )}
          </div>
        </section>

        {/* Card 3: Costo y ganancia */}
        <section className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 className="font-display text-base font-bold text-zinc-950">
              Costo y ganancia ({currency})
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Ingresa cuánto te costó y en cuánto lo vendiste para calcular tu ganancia automática.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Costo de compra
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                placeholder="0"
                className="w-full px-3.5 py-3 text-sm font-mono tabular-nums bg-white border border-zinc-300 rounded-lg text-zinc-950 focus:border-violet-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-900 mb-1.5">
                Precio de venta al cliente
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={salePrice}
                onChange={(e) => setSalePrice(e.target.value)}
                placeholder="0"
                className="w-full px-3.5 py-3 text-sm font-mono font-semibold tabular-nums bg-white border border-zinc-400 rounded-lg text-zinc-950 focus:border-violet-600 focus:outline-none"
              />
            </div>
          </div>

          {/* Live profit strip */}
          <div className="grid grid-cols-3 gap-3 p-4 bg-zinc-50 border border-zinc-200 rounded-xl">
            <div>
              <p className="text-[11px] text-zinc-500">Costo</p>
              <p className="font-mono text-sm sm:text-base font-semibold tabular-nums text-zinc-950 mt-0.5">
                {formatMoney(numCost, currency)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-500">Ganancia neta</p>
              <p
                className={`font-mono text-sm sm:text-base font-bold tabular-nums mt-0.5 ${
                  netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {formatMoney(netProfit, currency)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-zinc-500">Margen</p>
              <p
                className={`font-mono text-sm sm:text-base font-semibold tabular-nums mt-0.5 ${
                  netProfit >= 0 ? 'text-violet-700' : 'text-red-700'
                }`}
              >
                {marginPct}%
              </p>
            </div>
          </div>
        </section>

        {/* Card 4: Pago y fiado */}
        <section className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="font-display text-base font-bold text-zinc-950">
              Pago y fiado (opcional)
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Indica si el cliente pagó todo, dejó anticipo o queda fiado.
            </p>
          </div>

          {!editingSale ? (
            <>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['contado', 'Pagado total'],
                    ['anticipo', 'Dio anticipo'],
                    ['fiado', 'Todo fiado'],
                  ] as [InitialPayMode, string][]
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setPayMode(val)}
                    className={`py-3 px-2 text-xs font-semibold rounded-lg border transition-colors ${
                      payMode === val
                        ? 'bg-zinc-950 text-white border-zinc-950'
                        : 'bg-white text-zinc-700 border-zinc-300 hover:bg-zinc-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {payMode === 'anticipo' && (
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                      Valor del anticipo
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={initialPaid}
                      onChange={(e) => setInitialPaid(e.target.value)}
                      placeholder="0"
                      className="w-full px-3.5 py-3 text-sm font-mono tabular-nums bg-white border border-zinc-300 rounded-lg text-zinc-950 focus:border-violet-600 focus:outline-none"
                    />
                  </div>
                )}
                {payMode !== 'fiado' && (
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                      Método de pago
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                      className="w-full px-3.5 py-3 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-950 focus:border-violet-600 focus:outline-none"
                    >
                      {(Object.keys(PAYMENT_METHOD_LABELS) as PaymentMethod[]).map((m) => (
                        <option key={m} value={m}>
                          {PAYMENT_METHOD_LABELS[m]}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {payMode !== 'contado' && (
                <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  Saldo pendiente por cobrar:{' '}
                  <strong className="font-mono tabular-nums">
                    {formatMoney(previewBalance, currency)}
                  </strong>
                </div>
              )}
            </>
          ) : (
            <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-lg text-xs space-y-1.5">
              <div className="flex justify-between">
                <span className="text-zinc-600">Pagado hasta hoy</span>
                <strong className="font-mono tabular-nums text-emerald-700">
                  {formatMoney(editingSale.amountPaid, currency)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-600">Nuevo saldo pendiente</span>
                <strong className="font-mono tabular-nums text-amber-800">
                  {formatMoney(previewBalance, currency)}
                </strong>
              </div>
              <p className="text-zinc-500 pt-1">
                Para registrar o borrar abonos usa la opción Abonos en Ventas o Fiados.
              </p>
            </div>
          )}
        </section>

        {/* Card 5: Notas */}
        <section className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-2">
          <label className="block font-display text-base font-bold text-zinc-950">
            Notas (opcional)
          </label>
          <textarea
            rows={3}
            maxLength={LIMITS.notes}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ej. Entregar el sábado, paga contraentrega..."
            className="w-full px-3.5 py-3 text-sm bg-white border border-zinc-300 rounded-lg text-zinc-950 placeholder:text-zinc-400 focus:border-violet-600 focus:outline-none resize-none"
          />
        </section>

        {/* Action Buttons */}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2 pb-4">
          <button
            type="button"
            disabled={saving}
            onClick={onCancel}
            className="w-full sm:w-auto px-6 py-3 text-sm font-medium text-zinc-700 bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 transition-colors"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto px-8 py-3 text-sm font-semibold text-white bg-violet-700 rounded-lg hover:bg-violet-800 disabled:opacity-50 transition-colors"
          >
            {saving ? 'Guardando...' : editingSale ? 'Guardar cambios' : 'Registrar venta'}
          </button>
        </div>
      </form>
    </div>
  );
}
