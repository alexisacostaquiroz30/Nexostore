import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  Client,
  CurrencyCode,
  Expense,
  ExpenseCategory,
  Payment,
  PaymentMethod,
  Sale,
  SaleCategory,
  SaleStatus,
  Supplier,
  SupplierCategory,
  UserProfile,
} from '../types';
import {
  clampStr,
  generateDocId,
  LIMITS,
  roundMoney,
  roundSignedMoney,
} from './validation';

const DEFAULT_PROFILE: Omit<UserProfile, 'ownerId' | 'createdAt' | 'updatedAt'> = {
  businessName: 'NEXO STORE',
  businessPhone: '',
  currency: 'COP',
  receiptFooter: 'Compra fácil, compra mejor · Gracias por tu confianza.',
};

export async function ensureUserProfile(uid: string): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const payload = {
      ownerId: uid,
      ...DEFAULT_PROFILE,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      ownerId: uid,
      ...DEFAULT_PROFILE,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  input: {
    businessName: string;
    businessPhone: string;
    currency: CurrencyCode;
    receiptFooter: string;
  }
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const clean = {
      businessName: clampStr(input.businessName, LIMITS.businessName) || 'Mi Negocio',
      businessPhone: clampStr(input.businessPhone, LIMITS.phone),
      currency: input.currency,
      receiptFooter: clampStr(input.receiptFooter, LIMITS.receiptFooter),
      updatedAt: serverTimestamp(),
    };
    await updateDoc(ref, clean);
    return {
      ownerId: uid,
      businessName: clean.businessName,
      businessPhone: clean.businessPhone,
      currency: clean.currency,
      receiptFooter: clean.receiptFooter,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Clients ---
export async function saveClient(
  uid: string,
  input: { name: string; phone: string; shoeSize: string; notes: string },
  existingId?: string
): Promise<Client> {
  const id = existingId || generateDocId('cli');
  const path = `clients/${id}`;
  const clean = {
    name: clampStr(input.name, LIMITS.name),
    phone: clampStr(input.phone, LIMITS.phone),
    shoeSize: clampStr(input.shoeSize, LIMITS.shoeSize),
    notes: clampStr(input.notes, LIMITS.notes),
  };
  try {
    const ref = doc(db, 'clients', id);
    if (existingId) {
      await updateDoc(ref, { ...clean, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { id, ownerId: uid, ...clean };
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteClient(id: string): Promise<void> {
  const path = `clients/${id}`;
  try {
    await deleteDoc(doc(db, 'clients', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Suppliers ---
export async function saveSupplier(
  uid: string,
  input: { name: string; phone: string; category: SupplierCategory; notes: string },
  existingId?: string
): Promise<Supplier> {
  const id = existingId || generateDocId('sup');
  const path = `suppliers/${id}`;
  const clean = {
    name: clampStr(input.name, LIMITS.name),
    phone: clampStr(input.phone, LIMITS.phone),
    category: input.category,
    notes: clampStr(input.notes, LIMITS.notes),
  };
  try {
    const ref = doc(db, 'suppliers', id);
    if (existingId) {
      await updateDoc(ref, { ...clean, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { id, ownerId: uid, ...clean };
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteSupplier(id: string): Promise<void> {
  const path = `suppliers/${id}`;
  try {
    await deleteDoc(doc(db, 'suppliers', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Sales & Payments ---
export interface SaleInput {
  saleDate: string;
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
  salePrice: number;
  status: SaleStatus;
  isCredit: boolean;
  amountPaid: number;
  paymentMethod: PaymentMethod;
  notes: string;
}

function buildNormalizedSaleFields(input: SaleInput, currency: CurrencyCode) {
  const costPrice = roundMoney(input.costPrice, currency);
  const shippingCost = roundMoney(input.shippingCost, currency);
  const packagingCost = roundMoney(input.packagingCost, currency);
  const commissionCost = roundMoney(input.commissionCost, currency);
  const extraCostTotal = roundMoney(shippingCost + packagingCost + commissionCost, currency);
  const salePrice = roundMoney(input.salePrice, currency);
  const netProfit = roundSignedMoney(salePrice - costPrice - extraCostTotal, currency);
  const amountPaid = Math.min(roundMoney(input.amountPaid, currency), salePrice);
  const balanceDue = roundMoney(Math.max(0, salePrice - amountPaid), currency);
  const isCredit = balanceDue > 0 ? true : input.isCredit;

  return {
    saleDate: input.saleDate,
    category: input.category,
    productName: clampStr(input.productName, LIMITS.productName),
    details: clampStr(input.details, LIMITS.details),
    clientId: clampStr(input.clientId, 128),
    clientName: clampStr(input.clientName, LIMITS.name),
    clientPhone: clampStr(input.clientPhone, LIMITS.phone),
    supplierId: clampStr(input.supplierId, 128),
    supplierName: clampStr(input.supplierName, LIMITS.name),
    costPrice,
    shippingCost,
    packagingCost,
    commissionCost,
    extraCostTotal,
    salePrice,
    netProfit,
    status: input.status,
    isCredit,
    amountPaid,
    balanceDue,
    paymentMethod: input.paymentMethod,
    notes: clampStr(input.notes, LIMITS.notes),
  };
}

export async function createSaleWithInitialPayment(
  uid: string,
  input: SaleInput,
  currency: CurrencyCode
): Promise<string> {
  const saleId = generateDocId('sal');
  const path = `sales/${saleId}`;
  const normalized = buildNormalizedSaleFields(input, currency);

  try {
    const batch = writeBatch(db);
    const saleRef = doc(db, 'sales', saleId);
    batch.set(saleRef, {
      ownerId: uid,
      ...normalized,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (normalized.amountPaid > 0) {
      const paymentId = generateDocId('pay');
      const paymentRef = doc(db, 'sales', saleId, 'payments', paymentId);
      batch.set(paymentRef, {
        ownerId: uid,
        saleId,
        paymentDate: normalized.saleDate,
        amount: normalized.amountPaid,
        method: normalized.paymentMethod,
        notes: normalized.balanceDue > 0 ? 'Anticipo inicial' : 'Pago completo',
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return saleId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSale(
  saleId: string,
  input: SaleInput,
  currency: CurrencyCode
): Promise<void> {
  const path = `sales/${saleId}`;
  const normalized = buildNormalizedSaleFields(input, currency);
  try {
    await updateDoc(doc(db, 'sales', saleId), {
      ...normalized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleSaleStatus(saleId: string, nextStatus: SaleStatus): Promise<void> {
  const path = `sales/${saleId}`;
  try {
    await updateDoc(doc(db, 'sales', saleId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchSalePayments(uid: string, saleId: string): Promise<Payment[]> {
  const path = `sales/${saleId}/payments`;
  try {
    const q = query(
      collection(db, 'sales', saleId, 'payments'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Payment, 'id'>),
      }))
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addSalePayment(
  uid: string,
  sale: Sale,
  input: { paymentDate: string; amount: number; method: PaymentMethod; notes: string },
  currency: CurrencyCode
): Promise<void> {
  const paymentId = generateDocId('pay');
  const path = `sales/${sale.id}/payments/${paymentId}`;
  const cleanAmount = roundMoney(input.amount, currency);
  if (cleanAmount <= 0 || cleanAmount > sale.balanceDue + 0.009) {
    throw new Error('El monto del abono debe ser mayor a 0 y no superar el saldo pendiente.');
  }
  const newAmountPaid = Math.min(sale.salePrice, roundMoney(sale.amountPaid + cleanAmount, currency));
  const newBalanceDue = roundMoney(Math.max(0, sale.salePrice - newAmountPaid), currency);

  try {
    const batch = writeBatch(db);
    const paymentRef = doc(db, 'sales', sale.id, 'payments', paymentId);
    const saleRef = doc(db, 'sales', sale.id);

    batch.set(paymentRef, {
      ownerId: uid,
      saleId: sale.id,
      paymentDate: input.paymentDate,
      amount: cleanAmount,
      method: input.method,
      notes: clampStr(input.notes, LIMITS.notes),
      createdAt: serverTimestamp(),
    });

    batch.update(saleRef, {
      amountPaid: newAmountPaid,
      balanceDue: newBalanceDue,
      isCredit: newBalanceDue > 0 ? true : sale.isCredit,
      paymentMethod: input.method,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteSalePayment(
  sale: Sale,
  payment: Payment,
  currency: CurrencyCode
): Promise<void> {
  const path = `sales/${sale.id}/payments/${payment.id}`;
  const newAmountPaid = roundMoney(Math.max(0, sale.amountPaid - payment.amount), currency);
  const newBalanceDue = roundMoney(Math.max(0, sale.salePrice - newAmountPaid), currency);
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'sales', sale.id, 'payments', payment.id));
    batch.update(doc(db, 'sales', sale.id), {
      amountPaid: newAmountPaid,
      balanceDue: newBalanceDue,
      isCredit: newBalanceDue > 0 ? true : sale.isCredit,
      paymentMethod: sale.paymentMethod,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteSaleWithPayments(uid: string, saleId: string): Promise<void> {
  const path = `sales/${saleId}`;
  try {
    const paymentsQuery = query(
      collection(db, 'sales', saleId, 'payments'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(paymentsQuery);
    const batch = writeBatch(db);
    for (const pDoc of snap.docs) {
      batch.delete(pDoc.ref);
    }
    batch.delete(doc(db, 'sales', saleId));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Expenses ---
export async function saveExpense(
  uid: string,
  input: {
    expenseDate: string;
    concept: string;
    category: ExpenseCategory;
    amount: number;
    notes: string;
  },
  currency: CurrencyCode,
  existingId?: string
): Promise<void> {
  const id = existingId || generateDocId('exp');
  const path = `expenses/${id}`;
  const clean = {
    expenseDate: input.expenseDate,
    concept: clampStr(input.concept, LIMITS.concept),
    category: input.category,
    amount: roundMoney(input.amount, currency),
    notes: clampStr(input.notes, LIMITS.notes),
  };
  try {
    const ref = doc(db, 'expenses', id);
    if (existingId) {
      await updateDoc(ref, { ...clean, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, {
        ownerId: uid,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteExpense(id: string): Promise<void> {
  const path = `expenses/${id}`;
  try {
    await deleteDoc(doc(db, 'expenses', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
