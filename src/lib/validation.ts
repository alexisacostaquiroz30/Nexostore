import {
  CurrencyCode,
  Expense,
  ExpenseCategory,
  Payment,
  PaymentMethod,
  PeriodPreset,
  Sale,
  SaleCategory,
  SupplierCategory,
  UserProfile,
} from '../types';

import nexoLogo from '../assets/nexo-logo.png';

export const BRAND_LOGO_URL = nexoLogo;
export const BRAND_NAME = 'NEXO STORE';
export const BRAND_SLOGAN = 'Compra fácil, compra mejor';

export function getDisplayBusinessName(raw?: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed || trimmed.toLowerCase() === 'mi negocio') {
    return BRAND_NAME;
  }
  return trimmed;
}

// Constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const LIMITS = {
  businessName: 80,
  name: 100,
  phone: 30,
  shoeSize: 20,
  productName: 120,
  concept: 120,
  details: 200,
  notes: 500,
  receiptFooter: 200,
  maxAmount: 999999999,
} as const;

export const DATE_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export const SALE_CATEGORY_LABELS: Record<SaleCategory, string> = {
  zapatillas: 'Zapatillas',
  relojes: 'Relojes',
  accesorios: 'Accesorios',
};

export const SUPPLIER_CATEGORY_LABELS: Record<SupplierCategory, string> = {
  zapatillas: 'Zapatillas',
  relojes: 'Relojes',
  accesorios: 'Accesorios',
  general: 'Varios / General',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  efectivo: 'Efectivo',
  nequi: 'Nequi',
  daviplata: 'Daviplata',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
  otro: 'Otro',
};

export const EXPENSE_CATEGORY_LABELS: Record<ExpenseCategory, string> = {
  publicidad: 'Publicidad',
  transporte: 'Transporte',
  empaques: 'Empaques / Bolsas',
  envios: 'Envíos generales',
  otros: 'Otros',
};

export function clampStr(val: string, max: number): string {
  return val.trim().slice(0, max);
}

export function roundMoney(val: number, currency: CurrencyCode = 'COP'): number {
  if (!Number.isFinite(val) || val < 0) return 0;
  const clamped = Math.min(val, LIMITS.maxAmount);
  return currency === 'COP' ? Math.round(clamped) : Math.round(clamped * 100) / 100;
}

export function roundSignedMoney(val: number, currency: CurrencyCode = 'COP'): number {
  if (!Number.isFinite(val)) return 0;
  const clamped = Math.max(-LIMITS.maxAmount, Math.min(val, LIMITS.maxAmount));
  return currency === 'COP' ? Math.round(clamped) : Math.round(clamped * 100) / 100;
}

export function parseMoneyInput(raw: string): number {
  if (!raw.trim()) return 0;
  // Remove currency symbols, spaces, and thousands dots used in COP
  const cleaned = raw.replace(/[^\d.,-]/g, '').replace(/\./g, '').replace(',', '.');
  const num = Number(cleaned);
  return Number.isFinite(num) ? Math.max(0, num) : 0;
}

export function formatMoney(amount: number, currency: CurrencyCode = 'COP'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency,
    minimumFractionDigits: currency === 'COP' ? 0 : 2,
    maximumFractionDigits: currency === 'COP' ? 0 : 2,
  }).format(safe);
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthISO(): string {
  return getTodayISO().slice(0, 7);
}

export function formatDateShort(iso: string): string {
  if (!DATE_REGEX.test(iso)) return iso;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

export function isDateInPeriod(
  isoDate: string,
  preset: PeriodPreset,
  selectedMonth: string
): boolean {
  if (preset === 'todo') return true;
  const today = getTodayISO();
  if (preset === 'hoy') return isoDate === today;
  if (preset === 'mes') return isoDate.slice(0, 7) === today.slice(0, 7);
  if (preset === 'mes_especifico') return isoDate.slice(0, 7) === selectedMonth;

  // 'semana': last 7 days including today (local time, Monday-friendly or rolling 7 days)
  const [ty, tm, td] = today.split('-').map(Number);
  const todayDt = new Date(ty, tm - 1, td);
  const dayOfWeek = todayDt.getDay(); // 0=Sun..6=Sat
  const diffToMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const monday = new Date(ty, tm - 1, td - diffToMonday);
  const [iy, im, id] = isoDate.split('-').map(Number);
  const itemDt = new Date(iy, im - 1, id);
  return itemDt >= monday && itemDt <= todayDt;
}

export function generateDocId(prefix: string): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '');
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 14) + Date.now().toString(36);
  return `${safePrefix}_${rand}`.slice(0, 128);
}

export function cleanWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  // Default Colombia country code (+57) when given a 10-digit mobile number starting with 3
  if (digits.length === 10 && digits.startsWith('3')) {
    return `57${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const cleaned = cleanWhatsAppPhone(phone);
  const encoded = encodeURIComponent(message);
  return cleaned ? `https://wa.me/${cleaned}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function buildReceiptMessage(
  sale: Sale,
  payments: Payment[],
  profile: UserProfile
): string {
  const cur = profile.currency || 'COP';
  const lines: string[] = [
    `*${getDisplayBusinessName(profile.businessName)}*`,
    `_${BRAND_SLOGAN}_`,
    `Fecha: ${formatDateShort(sale.saleDate)}`,
    `Cliente: ${sale.clientName}`,
    '',
    `*Producto:* ${sale.productName}`,
    `Categoría: ${SALE_CATEGORY_LABELS[sale.category]}`,
  ];

  if (sale.details) {
    lines.push(`Detalles: ${sale.details}`);
  }

  lines.push(`Estado: ${sale.status === 'entregado' ? 'Entregado' : 'Pendiente'}`);
  lines.push('');
  lines.push(`Total del pedido: ${formatMoney(sale.salePrice, cur)}`);
  lines.push(`Total pagado/abonado: ${formatMoney(sale.amountPaid, cur)}`);

  if (sale.balanceDue > 0) {
    lines.push(`*Saldo pendiente: ${formatMoney(sale.balanceDue, cur)}*`);
  } else {
    lines.push(`*Estado de pago: Pagado en su totalidad*`);
  }

  if (payments.length > 0) {
    lines.push('');
    lines.push('Historial de pagos:');
    for (const p of payments) {
      lines.push(
        `- ${formatDateShort(p.paymentDate)}: ${formatMoney(p.amount, cur)} (${PAYMENT_METHOD_LABELS[p.method]})`
      );
    }
  }

  if (profile.receiptFooter) {
    lines.push('');
    lines.push(profile.receiptFooter);
  }
  if (profile.businessPhone) {
    lines.push(`Contacto: ${profile.businessPhone}`);
  }

  return lines.join('\n');
}

export function buildDebtReminderMessage(
  clientName: string,
  salesWithDebt: Sale[],
  profile: UserProfile
): string {
  const cur = profile.currency || 'COP';
  const totalDebt = salesWithDebt.reduce((acc, s) => acc + s.balanceDue, 0);
  const lines = [
    `Hola ${clientName}, te escribo de *${getDisplayBusinessName(profile.businessName)}* para compartirte el resumen de tu saldo pendiente:`,
    '',
  ];
  for (const s of salesWithDebt) {
    lines.push(
      `- ${s.productName} (${formatDateShort(s.saleDate)}): saldo ${formatMoney(s.balanceDue, cur)}`
    );
  }
  lines.push('');
  lines.push(`*Total pendiente: ${formatMoney(totalDebt, cur)}*`);
  lines.push('Quedo atento cuando quieras realizar tu abono. Muchas gracias.');
  return lines.join('\n');
}

function escapeCsvCell(val: string | number | boolean): string {
  const str = String(val ?? '');
  if (/[",;\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number | boolean)[][]) {
  const bom = '\uFEFF';
  const content =
    bom +
    [
      headers.map(escapeCsvCell).join(';'),
      ...rows.map((r) => r.map(escapeCsvCell).join(';')),
    ].join('\r\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportSalesCsv(sales: Sale[], filename = 'ventas_nexo_store.csv') {
  const headers = [
    'Fecha',
    'Categoría',
    'Producto',
    'Detalles',
    'Cliente',
    'WhatsApp',
    'Proveedor',
    'Costo compra',
    'Precio venta',
    'Ganancia neta',
    'Margen (%)',
    'Estado',
    'Fiado',
    'Pagado',
    'Saldo pendiente',
    'Método pago',
    'Notas',
  ];
  const rows = sales.map((s) => {
    const margin = s.salePrice > 0 ? ((s.netProfit / s.salePrice) * 100).toFixed(1) : '0';
    return [
      s.saleDate,
      SALE_CATEGORY_LABELS[s.category],
      s.productName,
      s.details,
      s.clientName,
      s.clientPhone,
      s.supplierName,
      s.costPrice,
      s.salePrice,
      s.netProfit,
      margin,
      s.status === 'entregado' ? 'Entregado' : 'Pendiente',
      s.isCredit ? 'Sí' : 'No',
      s.amountPaid,
      s.balanceDue,
      PAYMENT_METHOD_LABELS[s.paymentMethod],
      s.notes,
    ];
  });
  downloadCsv(filename, headers, rows);
}

export function exportExpensesCsv(expenses: Expense[], filename = 'gastos_nexo_store.csv') {
  const headers = ['Fecha', 'Concepto', 'Categoría', 'Monto', 'Notas'];
  const rows = expenses.map((e) => [
    e.expenseDate,
    e.concept,
    EXPENSE_CATEGORY_LABELS[e.category],
    e.amount,
    e.notes,
  ]);
  downloadCsv(filename, headers, rows);
}

export function friendlyAuthError(code: string): string {
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Correo o contraseña incorrectos. Verifica tus datos e inténtalo de nuevo.';
    case 'auth/email-already-in-use':
      return 'Ya existe una cuenta registrada con este correo.';
    case 'auth/weak-password':
      return 'La contraseña debe tener al menos 6 caracteres.';
    case 'auth/invalid-email':
      return 'El formato del correo electrónico no es válido.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos seguidos. Espera un momento antes de volver a intentar.';
    case 'auth/operation-not-allowed':
      return 'El acceso con correo y contraseña aún no está activado en Firebase Console. Actívalo en Authentication > Sign-in method.';
    case 'auth/popup-closed-by-user':
      return 'Se cerró la ventana antes de completar el inicio de sesión.';
    case 'auth/popup-blocked':
      return 'El navegador bloqueó la ventana de Google. Permite las ventanas emergentes en tu navegador e inténtalo de nuevo.';
    case 'auth/cancelled-popup-request':
      return 'Se canceló la solicitud de inicio de sesión. Intenta tocar el botón una sola vez.';
    case 'auth/unauthorized-domain':
      return 'Este dominio aún no está autorizado en Firebase Console. Agrégalo en Authentication → Settings → Authorized domains.';
    case 'auth/account-exists-with-different-credential':
      return 'Ya existe una cuenta con este correo usando otro método de acceso. Inicia sesión con correo y contraseña.';
    case 'auth/network-request-failed':
      return 'No hay conexión con el servidor. Revisa tu internet.';
    default:
      return code
        ? `No se pudo completar la acción (${code}). Inténtalo nuevamente.`
        : 'No se pudo completar la acción. Inténtalo nuevamente.';
  }
}
