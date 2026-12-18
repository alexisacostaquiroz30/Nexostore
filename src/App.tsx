/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  ReceiptText,
  Settings,
  ShoppingBag,
  Truck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  Client,
  Expense,
  NavSection,
  PeriodPreset,
  Sale,
  Supplier,
  UserProfile,
} from './types';
import {
  deleteClient,
  deleteExpense,
  deleteSaleWithPayments,
  deleteSupplier,
  ensureUserProfile,
  toggleSaleStatus,
} from './lib/store';
import {
  BRAND_NAME,
  BRAND_SLOGAN,
  getCurrentMonthISO,
  getDisplayBusinessName,
} from './lib/validation';
import { BrandLogo } from './components/BrandLogo';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { DashboardView } from './components/DashboardView';
import { SalesView } from './components/SalesView';
import { FiadosView } from './components/FiadosView';
import { ExpensesView } from './components/ExpensesView';
import { DirectoryView } from './components/DirectoryView';
import { SettingsView } from './components/SettingsView';
import { SaleFormView } from './components/SaleFormView';
import { PaymentsModal } from './components/PaymentsModal';
import { ReceiptModal } from './components/ReceiptModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Toast, ToastMessage } from './components/Toast';

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'resumen', label: 'Resumen', icon: LayoutDashboard },
  { id: 'ventas', label: 'Ventas', icon: ShoppingBag },
  { id: 'fiados', label: 'Fiados', icon: Wallet },
  { id: 'gastos', label: 'Gastos', icon: ReceiptText },
  { id: 'clientes', label: 'Clientes', icon: Users },
  { id: 'proveedores', label: 'Proveedores', icon: Truck },
  { id: 'ajustes', label: 'Ajustes', icon: Settings },
];

const SECTION_TITLES: Record<NavSection, string> = {
  resumen: 'Resumen del negocio',
  ventas: 'Ventas y encargos',
  nueva_venta: 'Registrar venta',
  fiados: 'Fiados y abonos',
  gastos: 'Gastos generales',
  clientes: 'Clientes',
  proveedores: 'Proveedores',
  ajustes: 'Configuración',
};

const EMPTY_PROFILE = (uid: string): UserProfile => ({
  ownerId: uid,
  businessName: BRAND_NAME,
  businessPhone: '',
  currency: 'COP',
  receiptFooter: `${BRAND_SLOGAN} · Gracias por tu confianza.`,
});

function AppShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [emailVerified, setEmailVerified] = useState(false);

  const [section, setSection] = useState<NavSection>('resumen');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [period, setPeriod] = useState<PeriodPreset>('mes');
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthISO());

  const [profile, setProfile] = useState<UserProfile>(() => EMPTY_PROFILE(''));
  const [sales, setSales] = useState<Sale[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  // Full-screen sale form & modals
  const [returnSection, setReturnSection] = useState<NavSection>('ventas');
  const [editingSale, setEditingSale] = useState<Sale | null>(null);
  const [paymentsSaleId, setPaymentsSaleId] = useState<string | null>(null);
  const [receiptSaleId, setReceiptSaleId] = useState<string | null>(null);

  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    action: () => Promise<void>;
  } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const [toast, setToast] = useState<ToastMessage | null>(null);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    const id = Date.now();
    setToast({ id, type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3500);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (current) => {
      setUser(current);
      setEmailVerified(Boolean(current?.emailVerified));
      setAuthReady(true);
      if (!current) {
        setSales([]);
        setExpenses([]);
        setClients([]);
        setSuppliers([]);
        setDataLoading(false);
      }
    });
    return unsub;
  }, []);

  const handleVerifiedRefresh = async () => {
    if (!auth.currentUser) return;
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    setUser(auth.currentUser);
    setEmailVerified(Boolean(auth.currentUser.emailVerified));
  };

  // Profile + live Firestore listeners gated strictly on verified auth
  const uid = user?.uid ?? '';
  useEffect(() => {
    if (!authReady || !uid || !emailVerified) return;

    setDataLoading(true);
    ensureUserProfile(uid)
      .then((prof) => setProfile(prof))
      .catch(() => setProfile(EMPTY_PROFILE(uid)));

    let loadedCount = 0;
    const markLoaded = () => {
      loadedCount += 1;
      if (loadedCount >= 4) setDataLoading(false);
    };

    const salesQ = query(collection(db, 'sales'), where('ownerId', '==', uid), limit(250));
    const unsubSales = onSnapshot(
      salesQ,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Sale, 'id'>) }))
          .sort((a, b) => b.saleDate.localeCompare(a.saleDate));
        setSales(list);
        markLoaded();
      },
      (error) => {
        setDataLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'sales');
      }
    );

    const expensesQ = query(collection(db, 'expenses'), where('ownerId', '==', uid), limit(250));
    const unsubExpenses = onSnapshot(
      expensesQ,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Expense, 'id'>) }))
          .sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));
        setExpenses(list);
        markLoaded();
      },
      (error) => {
        setDataLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'expenses');
      }
    );

    const clientsQ = query(collection(db, 'clients'), where('ownerId', '==', uid), limit(250));
    const unsubClients = onSnapshot(
      clientsQ,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Client, 'id'>) }))
          .sort((a, b) => a.name.localeCompare(b.name, 'es'));
        setClients(list);
        markLoaded();
      },
      (error) => {
        setDataLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'clients');
      }
    );

    const suppliersQ = query(collection(db, 'suppliers'), where('ownerId', '==', uid), limit(250));
    const unsubSuppliers = onSnapshot(
      suppliersQ,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Supplier, 'id'>) }))
          .sort((a, b) => a.name.localeCompare(b.name, 'es'));
        setSuppliers(list);
        markLoaded();
      },
      (error) => {
        setDataLoading(false);
        handleFirestoreError(error, OperationType.LIST, 'suppliers');
      }
    );

    return () => {
      unsubSales();
      unsubExpenses();
      unsubClients();
      unsubSuppliers();
    };
  }, [authReady, uid, emailVerified]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-sm font-medium text-slate-500">Cargando...</p>
      </div>
    );
  }

  if (!user || !emailVerified) {
    return <AuthGate user={user} onVerifiedRefresh={handleVerifiedRefresh} />;
  }

  const pendingCount = sales.filter((s) => s.status === 'pendiente').length;
  const debtCount = sales.filter((s) => s.balanceDue > 0).length;

  const activePaymentsSale = sales.find((s) => s.id === paymentsSaleId) ?? null;
  const activeReceiptSale = sales.find((s) => s.id === receiptSaleId) ?? null;

  const openNewSale = () => {
    if (section !== 'nueva_venta') setReturnSection(section);
    setEditingSale(null);
    setSection('nueva_venta');
    setMobileMenuOpen(false);
  };

  const openEditSale = (s: Sale) => {
    if (section !== 'nueva_venta') setReturnSection(section);
    setEditingSale(s);
    setSection('nueva_venta');
    setMobileMenuOpen(false);
  };

  const closeSaleForm = () => {
    setEditingSale(null);
    setSection(returnSection === 'nueva_venta' ? 'ventas' : returnSection);
  };

  const handleToggleStatus = async (s: Sale) => {
    const next = s.status === 'pendiente' ? 'entregado' : 'pendiente';
    try {
      await toggleSaleStatus(s.id, next);
      notify('success', next === 'entregado' ? 'Pedido marcado como entregado.' : 'Pedido marcado como pendiente.');
    } catch {
      notify('error', 'No se pudo actualizar el estado.');
    }
  };

  const handleConfirmDeleteSale = (s: Sale) => {
    setConfirmState({
      title: 'Eliminar venta',
      description: `Se eliminará "${s.productName}" de ${s.clientName} junto con sus abonos registrados. Esta acción no se puede deshacer.`,
      confirmLabel: 'Eliminar',
      action: async () => {
        await deleteSaleWithPayments(uid, s.id);
        notify('success', 'Venta eliminada.');
      },
    });
  };

  const handleConfirmDeleteExpense = (e: Expense) => {
    setConfirmState({
      title: 'Eliminar gasto',
      description: `Se eliminará el gasto "${e.concept}". Esta acción no se puede deshacer.`,
      confirmLabel: 'Eliminar',
      action: async () => {
        await deleteExpense(e.id);
        notify('success', 'Gasto eliminado.');
      },
    });
  };

  const handleConfirmDeleteClient = (c: Client) => {
    setConfirmState({
      title: 'Eliminar cliente',
      description: `Se eliminará a "${c.name}" del directorio. Las ventas anteriores conservarán su nombre y registro.`,
      confirmLabel: 'Eliminar',
      action: async () => {
        await deleteClient(c.id);
        notify('success', 'Cliente eliminado.');
      },
    });
  };

  const handleConfirmDeleteSupplier = (sup: Supplier) => {
    setConfirmState({
      title: 'Eliminar proveedor',
      description: `Se eliminará a "${sup.name}" del directorio. Las ventas anteriores conservarán su nombre.`,
      confirmLabel: 'Eliminar',
      action: async () => {
        await deleteSupplier(sup.id);
        notify('success', 'Proveedor eliminado.');
      },
    });
  };

  const runConfirmedAction = async () => {
    if (!confirmState) return;
    setConfirmBusy(true);
    try {
      await confirmState.action();
      setConfirmState(null);
    } catch {
      notify('error', 'No se pudo completar la eliminación.');
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleNavSelect = (next: NavSection) => {
    setSection(next);
    setMobileMenuOpen(false);
  };

  const mobileBottomItems: NavSection[] = ['resumen', 'ventas', 'fiados', 'gastos'];

  return (
    <div className="min-h-screen bg-zinc-50 flex">
      {/* Desktop Obsidian Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#050507] text-zinc-300 border-r border-zinc-900">
        <div className="h-20 px-5 flex items-center gap-3 border-b border-zinc-800/80">
          <BrandLogo className="w-11 h-11" alt={BRAND_NAME} />
          <div className="min-w-0">
            <span className="block font-display text-sm font-bold tracking-tight text-white truncate">
              {getDisplayBusinessName(profile.businessName)}
            </span>
            <span className="block text-[11px] text-violet-300 truncate">{BRAND_SLOGAN}</span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              section === item.id || (section === 'nueva_venta' && item.id === 'ventas');
            const count =
              item.id === 'ventas'
                ? pendingCount
                : item.id === 'fiados'
                ? debtCount
                : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavSelect(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-zinc-900 text-white border border-violet-500/40'
                    : 'text-zinc-400 hover:bg-zinc-900/70 hover:text-white border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-violet-400' : 'text-zinc-500'}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {count > 0 && (
                  <span className={`font-mono text-xs tabular-nums ${active ? 'text-violet-300' : 'text-zinc-500'}`}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-zinc-800/80 space-y-2">
          <p className="text-xs text-zinc-400 truncate px-2">{user.email}</p>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full flex items-center gap-2.5 px-2 py-2 text-xs font-medium text-zinc-300 hover:text-white hover:bg-zinc-900 rounded-lg transition-colors"
          >
            <LogOut className="w-4 h-4 text-zinc-500" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-zinc-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-[#050507] text-zinc-200 flex flex-col h-full">
            <div className="h-16 px-4 flex items-center justify-between border-b border-zinc-800/80">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandLogo className="w-9 h-9" alt={BRAND_NAME} />
                <span className="font-display text-sm font-bold text-white truncate">
                  {getDisplayBusinessName(profile.businessName)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Cerrar menú"
                className="p-1.5 text-zinc-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = section === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavSelect(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg ${
                      active ? 'bg-zinc-900 text-white border border-violet-500/40' : 'text-zinc-400 border border-transparent'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-violet-400' : 'text-zinc-500'}`} />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-zinc-800/80">
              <p className="text-xs text-zinc-400 truncate mb-2">{user.email}</p>
              <button
                type="button"
                onClick={() => signOut(auth)}
                className="w-full flex items-center gap-2 px-2 py-2 text-xs font-medium text-zinc-300 hover:text-white rounded-lg"
              >
                <LogOut className="w-4 h-4" />
                Cerrar sesión
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-white border-b border-zinc-200 px-4 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menú"
              className="lg:hidden p-1.5 text-zinc-600 hover:text-zinc-950 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <BrandLogo className="lg:hidden w-8 h-8" alt={BRAND_NAME} />
            <h1 className="font-display text-base lg:text-lg font-bold text-zinc-950 truncate whitespace-nowrap">
              {section === 'nueva_venta' && editingSale
                ? 'Editar venta'
                : SECTION_TITLES[section]}
            </h1>
          </div>

          {section !== 'nueva_venta' && (
            <button
              type="button"
              onClick={openNewSale}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Nueva venta
            </button>
          )}
        </header>

        <main className="flex-1 p-4 lg:p-8 pb-24 lg:pb-10 max-w-[1320px] w-full mx-auto">
          {section === 'nueva_venta' && (
            <SaleFormView
              uid={uid}
              currency={profile.currency}
              clients={clients}
              suppliers={suppliers}
              editingSale={editingSale}
              onCancel={closeSaleForm}
              onSaved={(msg) => {
                notify('success', msg);
                closeSaleForm();
              }}
            />
          )}

          {section === 'resumen' && (
            <DashboardView
              sales={sales}
              expenses={expenses}
              profile={profile}
              period={period}
              selectedMonth={selectedMonth}
              onPeriodChange={setPeriod}
              onMonthChange={setSelectedMonth}
              onNewSale={openNewSale}
              onNavigate={handleNavSelect}
              onMarkDelivered={handleToggleStatus}
            />
          )}

          {section === 'ventas' && (
            <SalesView
              sales={sales}
              currency={profile.currency}
              loading={dataLoading}
              onNewSale={openNewSale}
              onEditSale={openEditSale}
              onDeleteSale={handleConfirmDeleteSale}
              onToggleStatus={handleToggleStatus}
              onOpenPayments={(s) => setPaymentsSaleId(s.id)}
              onOpenReceipt={(s) => setReceiptSaleId(s.id)}
            />
          )}

          {section === 'fiados' && (
            <FiadosView
              sales={sales}
              profile={profile}
              onOpenPayments={(s) => setPaymentsSaleId(s.id)}
              onOpenReceipt={(s) => setReceiptSaleId(s.id)}
            />
          )}

          {section === 'gastos' && (
            <ExpensesView
              uid={uid}
              expenses={expenses}
              currency={profile.currency}
              loading={dataLoading}
              onDeleteExpense={handleConfirmDeleteExpense}
              onNotify={notify}
            />
          )}

          {section === 'clientes' && (
            <DirectoryView
              mode="clients"
              uid={uid}
              currency={profile.currency}
              clients={clients}
              suppliers={suppliers}
              sales={sales}
              onDeleteClient={handleConfirmDeleteClient}
              onDeleteSupplier={handleConfirmDeleteSupplier}
              onNotify={notify}
            />
          )}

          {section === 'proveedores' && (
            <DirectoryView
              mode="suppliers"
              uid={uid}
              currency={profile.currency}
              clients={clients}
              suppliers={suppliers}
              sales={sales}
              onDeleteClient={handleConfirmDeleteClient}
              onDeleteSupplier={handleConfirmDeleteSupplier}
              onNotify={notify}
            />
          )}

          {section === 'ajustes' && (
            <SettingsView
              user={user}
              profile={profile}
              onProfileSaved={setProfile}
              onNotify={notify}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Nav (compact, <= 15% cap) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-15 bg-white border-t border-zinc-200 grid grid-cols-4">
        {mobileBottomItems.map((id) => {
          const item = NAV_ITEMS.find((n) => n.id === id)!;
          const Icon = item.icon;
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleNavSelect(id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                active ? 'text-violet-700' : 'text-zinc-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <PaymentsModal
        open={Boolean(activePaymentsSale)}
        uid={uid}
        currency={profile.currency}
        sale={activePaymentsSale}
        onClose={() => setPaymentsSaleId(null)}
        onUpdated={(msg) => notify('success', msg)}
      />

      <ReceiptModal
        open={Boolean(activeReceiptSale)}
        uid={uid}
        sale={activeReceiptSale}
        profile={profile}
        onClose={() => setReceiptSaleId(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ''}
        description={confirmState?.description ?? ''}
        confirmLabel={confirmState?.confirmLabel ?? 'Eliminar'}
        destructive
        busy={confirmBusy}
        onConfirm={runConfirmedAction}
        onCancel={() => setConfirmState(null)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
