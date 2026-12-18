import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, MessageCircle, Printer, X } from 'lucide-react';
import { Payment, Sale, UserProfile } from '../types';
import { fetchSalePayments } from '../lib/store';
import {
  BRAND_LOGO_URL,
  BRAND_NAME,
  BRAND_SLOGAN,
  buildReceiptMessage,
  buildWhatsAppUrl,
  formatDateShort,
  formatMoney,
  getDisplayBusinessName,
  PAYMENT_METHOD_LABELS,
  SALE_CATEGORY_LABELS,
} from '../lib/validation';
import { BrandLogo } from './BrandLogo';

interface ReceiptModalProps {
  open: boolean;
  uid: string;
  sale: Sale | null;
  profile: UserProfile;
  onClose: () => void;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function downloadReceiptPng(sale: Sale, payments: Payment[], profile: UserProfile) {
  const cur = profile.currency || 'COP';
  const width = 760;
  const headerH = 220;
  const paymentRows = payments.length;
  const baseBodyH = 420 + (sale.details ? 42 : 0);
  const paymentsH = paymentRows > 0 ? 58 + paymentRows * 36 : 0;
  const footerH = 100;
  const height = headerH + baseBodyH + paymentsH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  // Obsidian header matching logo
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, width, headerH);

  // Violet accent stripe below header
  const grad = ctx.createLinearGradient(0, 0, width, 0);
  grad.addColorStop(0, '#5b21b6');
  grad.addColorStop(0.5, '#7c3aed');
  grad.addColorStop(1, '#5b21b6');
  ctx.fillStyle = grad;
  ctx.fillRect(0, headerH - 6, width, 6);

  // Logo image (circular clip)
  const logo = await loadImage(BRAND_LOGO_URL);
  if (logo) {
    const size = 128;
    const lx = width / 2 - size / 2;
    const ly = 22;
    ctx.save();
    ctx.beginPath();
    ctx.arc(lx + size / 2, ly + size / 2, size / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(logo, lx, ly, size, size);
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(getDisplayBusinessName(profile.businessName), width / 2, 178);

  ctx.fillStyle = '#c4b5fd';
  ctx.font = '500 14px "DM Sans", system-ui, sans-serif';
  const sub = profile.businessPhone
    ? `${BRAND_SLOGAN}  ·  ${profile.businessPhone}`
    : BRAND_SLOGAN;
  ctx.fillText(sub, width / 2, 200);

  // Body
  let y = headerH + 46;
  const padX = 56;
  const rightX = width - padX;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#71717a';
  ctx.font = '600 13px "DM Sans", system-ui, sans-serif';
  ctx.fillText('COMPROBANTE DE PEDIDO', padX, y);
  ctx.textAlign = 'right';
  ctx.fillText(formatDateShort(sale.saleDate), rightX, y);

  y += 22;
  ctx.strokeStyle = '#e4e4e7';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(padX, y);
  ctx.lineTo(rightX, y);
  ctx.stroke();

  const drawRow = (label: string, value: string, valueColor = '#09090b', bold = false) => {
    y += 40;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#52525b';
    ctx.font = '500 17px "DM Sans", system-ui, sans-serif';
    ctx.fillText(label, padX, y);

    ctx.textAlign = 'right';
    ctx.fillStyle = valueColor;
    ctx.font = `${bold ? '700' : '600'} 17px "DM Sans", system-ui, sans-serif`;
    ctx.fillText(value.slice(0, 40), rightX, y);
  };

  drawRow('Cliente', sale.clientName);
  drawRow('Producto', sale.productName);
  drawRow('Categoría', SALE_CATEGORY_LABELS[sale.category]);
  if (sale.details) {
    drawRow('Detalles', sale.details);
  }
  drawRow(
    'Estado del pedido',
    sale.status === 'entregado' ? 'Entregado' : 'Pendiente',
    sale.status === 'entregado' ? '#15803d' : '#b45309',
    true
  );

  // Totals box
  y += 32;
  ctx.fillStyle = '#f4f4f6';
  ctx.fillRect(padX, y, width - padX * 2, 160);
  ctx.strokeStyle = '#e4e4e7';
  ctx.strokeRect(padX, y, width - padX * 2, 160);

  let ty = y + 42;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#52525b';
  ctx.font = '500 17px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Total del pedido', padX + 24, ty);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#09090b';
  ctx.font = '600 19px "JetBrains Mono", monospace';
  ctx.fillText(formatMoney(sale.salePrice, cur), rightX - 24, ty);

  ty += 42;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#52525b';
  ctx.font = '500 17px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Pagado / abonado', padX + 24, ty);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#15803d';
  ctx.font = '600 19px "JetBrains Mono", monospace';
  ctx.fillText(formatMoney(sale.amountPaid, cur), rightX - 24, ty);

  ty += 22;
  ctx.strokeStyle = '#d4d4d8';
  ctx.beginPath();
  ctx.moveTo(padX + 24, ty);
  ctx.lineTo(rightX - 24, ty);
  ctx.stroke();

  ty += 34;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#09090b';
  ctx.font = '700 19px "DM Sans", system-ui, sans-serif';
  ctx.fillText('Saldo pendiente', padX + 24, ty);
  ctx.textAlign = 'right';
  ctx.fillStyle = sale.balanceDue > 0 ? '#b45309' : '#15803d';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText(formatMoney(sale.balanceDue, cur), rightX - 24, ty);

  y += 160;

  if (payments.length > 0) {
    y += 42;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#09090b';
    ctx.font = '700 15px "DM Sans", system-ui, sans-serif';
    ctx.fillText('Historial de abonos', padX, y);
    for (const p of payments) {
      y += 34;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#52525b';
      ctx.font = '500 15px "DM Sans", system-ui, sans-serif';
      ctx.fillText(`${formatDateShort(p.paymentDate)}  ·  ${PAYMENT_METHOD_LABELS[p.method]}`, padX, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#09090b';
      ctx.font = '600 15px "JetBrains Mono", monospace';
      ctx.fillText(formatMoney(p.amount, cur), rightX, y);
    }
  }

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#71717a';
  ctx.font = '500 14px "DM Sans", system-ui, sans-serif';
  const footerText = profile.receiptFooter || `${BRAND_SLOGAN} · Gracias por tu compra.`;
  ctx.fillText(footerText.slice(0, 72), width / 2, height - 38);

  const link = document.createElement('a');
  const safeClient = sale.clientName.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 24) || 'cliente';
  link.download = `comprobante_nexo_${safeClient}_${sale.saleDate}.png`;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function ReceiptModal({ open, uid, sale, profile, onClose }: ReceiptModalProps) {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!open || !sale) return;
    setCopied(false);
    fetchSalePayments(uid, sale.id)
      .then(setPayments)
      .catch(() => setPayments([]));
  }, [open, sale, uid]);

  if (!open || !sale) return null;

  const cur = profile.currency || 'COP';
  const message = buildReceiptMessage(sale, payments, profile);
  const waUrl = buildWhatsAppUrl(sale.clientPhone, message);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownloadPng = async () => {
    setDownloading(true);
    try {
      await downloadReceiptPng(sale, payments, profile);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
    >
      <div className="w-full max-w-md bg-white border border-zinc-200 rounded-xl my-auto overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200">
          <h2 id="receipt-modal-title" className="font-display text-base font-bold text-zinc-950">
            Comprobante de pedido
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 text-zinc-400 hover:text-zinc-800 rounded-lg hover:bg-zinc-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 max-h-[82vh] overflow-y-auto">
          {/* Printable clean receipt WITH NEXO STORE logo */}
          <div
            id="receipt-printable"
            className="border border-zinc-200 rounded-xl bg-white overflow-hidden text-sm"
          >
            <div className="bg-[#050507] border-b-4 border-violet-600 px-5 py-5 text-center">
              <div className="flex justify-center mb-2.5">
                <BrandLogo className="w-20 h-20" alt={BRAND_NAME} />
              </div>
              <p className="font-display text-lg font-bold tracking-tight text-white">
                {getDisplayBusinessName(profile.businessName)}
              </p>
              <p className="text-xs text-violet-300 mt-0.5">{BRAND_SLOGAN}</p>
              {profile.businessPhone && (
                <p className="text-[11px] text-zinc-400 mt-1">{profile.businessPhone}</p>
              )}
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between text-[11px] text-zinc-500 border-b border-zinc-200 pb-2">
                <span className="font-semibold text-zinc-700">Comprobante de pedido</span>
                <span>{formatDateShort(sale.saleDate)}</span>
              </div>

              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between gap-4">
                  <span className="text-zinc-500">Cliente</span>
                  <span className="font-semibold text-zinc-950 text-right">{sale.clientName}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-zinc-500">Producto</span>
                  <span className="font-semibold text-zinc-950 text-right">{sale.productName}</span>
                </div>
                <div className="flex justify-between gap-4">
                  <span className="text-zinc-500">Categoría</span>
                  <span className="text-zinc-800">{SALE_CATEGORY_LABELS[sale.category]}</span>
                </div>
                {sale.details && (
                  <div className="flex justify-between gap-4">
                    <span className="text-zinc-500">Detalles</span>
                    <span className="text-zinc-800 text-right">{sale.details}</span>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <span className="text-zinc-500">Estado</span>
                  <span
                    className={`font-semibold ${
                      sale.status === 'entregado' ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {sale.status === 'entregado' ? 'Entregado' : 'Pendiente'}
                  </span>
                </div>
              </div>

              <div className="bg-zinc-50 border border-zinc-200 rounded-lg p-3.5 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-zinc-600">Total del pedido</span>
                  <span className="font-mono font-semibold tabular-nums text-zinc-950">
                    {formatMoney(sale.salePrice, cur)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-600">Pagado / abonado</span>
                  <span className="font-mono font-semibold tabular-nums text-emerald-700">
                    {formatMoney(sale.amountPaid, cur)}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold pt-2 border-t border-zinc-200">
                  <span className="text-zinc-950">Saldo pendiente</span>
                  <span
                    className={`font-mono tabular-nums ${
                      sale.balanceDue > 0 ? 'text-amber-800' : 'text-emerald-700'
                    }`}
                  >
                    {formatMoney(sale.balanceDue, cur)}
                  </span>
                </div>
              </div>

              {payments.length > 0 && (
                <div className="border-t border-dashed border-zinc-300 pt-3">
                  <p className="text-xs font-semibold text-zinc-800 mb-1.5">Abonos registrados</p>
                  <div className="space-y-1 text-xs text-zinc-600">
                    {payments.map((p) => (
                      <div key={p.id} className="flex justify-between">
                        <span>
                          {formatDateShort(p.paymentDate)} · {PAYMENT_METHOD_LABELS[p.method]}
                        </span>
                        <span className="font-mono tabular-nums">
                          {formatMoney(p.amount, cur)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {profile.receiptFooter && (
                <p className="text-center text-xs text-zinc-500 pt-2 border-t border-zinc-100">
                  {profile.receiptFooter}
                </p>
              )}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadPng}
              className="col-span-2 py-2.5 px-4 bg-violet-700 text-white text-sm font-semibold rounded-lg hover:bg-violet-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              {downloading ? 'Generando imagen...' : 'Descargar comprobante con logo (PNG)'}
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="col-span-2 py-2.5 px-4 bg-zinc-950 text-white text-sm font-semibold rounded-lg hover:bg-zinc-800 transition-colors flex items-center justify-center gap-2"
            >
              <MessageCircle className="w-4 h-4" />
              Enviar resumen por WhatsApp
            </a>
            <button
              type="button"
              onClick={handleCopy}
              className="py-2 px-3 text-xs font-semibold text-zinc-800 bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 transition-colors flex items-center justify-center gap-1.5"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copiado' : 'Copiar texto'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="py-2 px-3 text-xs font-semibold text-zinc-800 bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 transition-colors flex items-center justify-center gap-1.5"
            >
              <Printer className="w-4 h-4" />
              Imprimir / PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
