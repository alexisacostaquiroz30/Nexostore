export type SaleCategory = 'zapatillas' | 'relojes' | 'accesorios';
export type SupplierCategory = SaleCategory | 'general';
export type SaleStatus = 'pendiente' | 'entregado';
export type PaymentMethod =
  | 'efectivo'
  | 'nequi'
  | 'daviplata'
  | 'transferencia'
  | 'tarjeta'
  | 'otro';
export type ExpenseCategory =
  | 'publicidad'
  | 'transporte'
  | 'empaques'
  | 'envios'
  | 'otros';
export type CurrencyCode = 'COP' | 'USD';

export type NavSection =
  | 'resumen'
  | 'ventas'
  | 'nueva_venta'
  | 'fiados'
  | 'gastos'
  | 'clientes'
  | 'proveedores'
  | 'ajustes';

export type PeriodPreset = 'hoy' | 'semana' | 'mes' | 'mes_especifico' | 'todo';

export interface UserProfile {
  ownerId: string;
  businessName: string;
  businessPhone: string;
  currency: CurrencyCode;
  receiptFooter: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Client {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  shoeSize: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Supplier {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  category: SupplierCategory;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Sale {
  id: string;
  ownerId: string;
  saleDate: string; // YYYY-MM-DD
  category: SaleCategory;
  productName: string;
  details: string;
  clientId: string;
  clientName: string;
  clientPhone: string;
  supplierId: string;
  supplierName: string;
  costPrice: number;
  shippingCost: number;
  packagingCost: number;
  commissionCost: number;
  extraCostTotal: number;
  salePrice: number;
  netProfit: number;
  status: SaleStatus;
  isCredit: boolean;
  amountPaid: number;
  balanceDue: number;
  paymentMethod: PaymentMethod;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Payment {
  id: string;
  ownerId: string;
  saleId: string;
  paymentDate: string; // YYYY-MM-DD
  amount: number;
  method: PaymentMethod;
  notes: string;
  createdAt?: unknown;
}

export interface Expense {
  id: string;
  ownerId: string;
  expenseDate: string; // YYYY-MM-DD
  concept: string;
  category: ExpenseCategory;
  amount: number;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
