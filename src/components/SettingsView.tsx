import React, { useEffect, useState } from 'react';
import { sendPasswordResetEmail, signOut, User } from 'firebase/auth';
import { LogOut, Mail } from 'lucide-react';
import { auth } from '../firebase';
import { CurrencyCode, UserProfile } from '../types';
import { updateUserProfile } from '../lib/store';
import { BRAND_NAME, BRAND_SLOGAN, getDisplayBusinessName, LIMITS } from '../lib/validation';
import { BrandLogo } from './BrandLogo';

interface SettingsViewProps {
  user: User;
  profile: UserProfile;
  onProfileSaved: (next: UserProfile) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function SettingsView({ user, profile, onProfileSaved, onNotify }: SettingsViewProps) {
  const [businessName, setBusinessName] = useState(profile.businessName);
  const [businessPhone, setBusinessPhone] = useState(profile.businessPhone);
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [receiptFooter, setReceiptFooter] = useState(profile.receiptFooter);
  const [saving, setSaving] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  useEffect(() => {
    setBusinessName(profile.businessName);
    setBusinessPhone(profile.businessPhone);
    setCurrency(profile.currency);
    setReceiptFooter(profile.receiptFooter);
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await updateUserProfile(user.uid, {
        businessName,
        businessPhone,
        currency,
        receiptFooter,
      });
      onProfileSaved(updated);
      onNotify('success', 'Datos del negocio actualizados.');
    } catch {
      onNotify('error', 'No se pudo guardar la configuración.');
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async () => {
    if (!user.email) return;
    setSendingReset(true);
    try {
      await sendPasswordResetEmail(auth, user.email);
      onNotify('success', `Enviamos el enlace para cambiar tu contraseña a ${user.email}.`);
    } catch {
      onNotify('error', 'No se pudo enviar el correo de recuperación.');
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <section className="bg-white border border-zinc-200 rounded-xl p-6">
        <h2 className="font-display text-base font-bold text-zinc-950">
          Marca y comprobantes
        </h2>
        <p className="text-xs text-zinc-500 mt-1 mb-5">
          Estos datos aparecen en el recibo que compartes con tus clientes por WhatsApp o PDF.
        </p>

        <div className="mb-5 flex items-center gap-4 bg-[#050507] rounded-xl p-4 border-b-2 border-violet-600">
          <BrandLogo className="w-16 h-16" alt={BRAND_NAME} />
          <div>
            <p className="font-display text-base font-bold text-white">
              {getDisplayBusinessName(businessName)}
            </p>
            <p className="text-xs text-violet-300">{BRAND_SLOGAN}</p>
            <p className="text-[11px] text-zinc-400 mt-1">
              Logo activo en la aplicación y en todos los comprobantes.
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                Nombre comercial
              </label>
              <input
                type="text"
                required
                maxLength={LIMITS.businessName}
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder={BRAND_NAME}
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:border-violet-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
                WhatsApp del negocio
              </label>
              <input
                type="tel"
                maxLength={LIMITS.phone}
                value={businessPhone}
                onChange={(e) => setBusinessPhone(e.target.value)}
                placeholder="Ej. 300 123 4567"
                className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:border-violet-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="sm:w-1/2">
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Moneda principal
            </label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:border-violet-600 focus:outline-none"
            >
              <option value="COP">Peso colombiano (COP)</option>
              <option value="USD">Dólar (USD)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700 mb-1.5">
              Mensaje al final del comprobante
            </label>
            <input
              type="text"
              maxLength={LIMITS.receiptFooter}
              value={receiptFooter}
              onChange={(e) => setReceiptFooter(e.target.value)}
              placeholder="Ej. Gracias por tu compra y confianza."
              className="w-full px-3 py-2 text-sm bg-white border border-zinc-300 rounded-lg focus:border-violet-600 focus:outline-none"
            />
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-violet-700 hover:bg-violet-800 rounded-lg disabled:opacity-50 transition-colors"
            >
              {saving ? 'Guardando...' : 'Guardar configuración'}
            </button>
          </div>
        </form>
      </section>

      <section className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold text-zinc-950">Cuenta y seguridad</h2>
          <p className="text-xs text-zinc-500 mt-1">
            Sesión iniciada como{' '}
            <span className="font-semibold text-zinc-800">{user.email}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={sendingReset}
            onClick={handleResetPassword}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-zinc-800 bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 disabled:opacity-50"
          >
            <Mail className="w-4 h-4" />
            {sendingReset ? 'Enviando...' : 'Enviar correo para cambiar contraseña'}
          </button>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100"
          >
            <LogOut className="w-4 h-4" />
            Cerrar sesión
          </button>
        </div>
      </section>
    </div>
  );
}
