import React, { useEffect, useState } from 'react';
import { jsPDF } from 'jspdf';
import { Check, Copy, Download, FileText, MessageCircle, X } from 'lucide-react';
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

async function getCircularLogoDataUrl(size = 256): Promise<string | null> {
  const logo = await loadImage(BRAND_LOGO_URL);
  if (!logo) return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Match obsidian header background behind circle for crisp PDF antialiasing
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(logo, 0, 0, size, size);
  ctx.restore();

  return canvas.toDataURL('image/png');
}

function safeClientSlug(name: string): string {
  return name.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 24) || 'cliente';
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function shareOrDownloadBlob(
  blob: Blob,
  filename: string,
  title: string,
  preferShare: boolean
): Promise<'shared' | 'downloaded'> {
  if (preferShare && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([blob], filename, { type: blob.type });
      if (typeof navigator.canShare !== 'function' || navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title,
        });
        return 'shared';
      }
    } catch (err: unknown) {
      // User dismissed share sheet — do not trigger duplicate download
      if (err instanceof Error && err.name === 'AbortError') {
        return 'shared';
      }
      // Fall through to normal download on share API failure
    }
  }
  downloadBlob(blob, filename);
  return 'downloaded';
}

async function buildReceiptPngBlob(
  sale: Sale,
  payments: Payment[],
  profile: UserProfile
): Promise<Blob | null> {
  const cur = profile.currency || 'COP';
  const width = 760;
  const headerH = 224;
  const paymentRows = payments.length;
  const baseBodyH = 420 + (sale.details ? 42 : 0);
  const paymentsH = paymentRows > 0 ? 58 + paymentRows * 36 : 0;
  const footerH = 100;
  const height = headerH + baseBodyH + paymentsH + footerH;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, width, headerH);

  const grad = ctx.createLinearGradient(0, 0, width, 0);
  grad.addColorStop(0, '#5b21b6');
  grad.addColorStop(0.5, '#7c3aed');
  grad.addColorStop(1, '#5b21b6');
  ctx.fillStyle = grad;
  ctx.fillRect(0, headerH - 6, width, 6);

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
      ctx.fillText(
        `${formatDateShort(p.paymentDate)}  ·  ${PAYMENT_METHOD_LABELS[p.method]}`,
        padX,
        y
      );
      ctx.textAlign = 'right';
      ctx.fillStyle = '#09090b';
      ctx.font = '600 15px "JetBrains Mono", monospace';
      ctx.fillText(formatMoney(p.amount, cur), rightX, y);
    }
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#71717a';
  ctx.font = '500 14px "DM Sans", system-ui, sans-serif';
  const footerText = profile.receiptFooter || `${BRAND_SLOGAN} · Gracias por tu compra.`;
  ctx.fillText(footerText.slice(0, 72), width / 2, height - 38);

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
}

async function buildReceiptPdfBlob(
  sale: Sale,
  payments: Payment[],
  profile: UserProfile
): Promise<Blob> {
  const cur = profile.currency || 'COP';
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
  const pageW = doc.internal.pageSize.getWidth(); // 148mm
  const pageH = doc.internal.pageSize.getHeight(); // 210mm
  const padX = 14;
  const rightX = pageW - padX;

  // Obsidian header
  const headerH = 52;
  doc.setFillColor(5, 5, 7);
  doc.rect(0, 0, pageW, headerH, 'F');

  // Violet accent stripe
  doc.setFillColor(124, 58, 237);
  doc.rect(0, headerH - 2, pageW, 2, 'F');

  // Logo
  const logoData = await getCircularLogoDataUrl(256);
  if (logoData) {
    const logoSize = 26;
    doc.addImage(logoData, 'PNG', pageW / 2 - logoSize / 2, 6, logoSize, logoSize);
  }

  // Brand name & slogan
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(getDisplayBusinessName(profile.businessName), pageW / 2, 39, { align: 'center' });

  doc.setTextColor(196, 181, 253);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const sub = profile.businessPhone
    ? `${BRAND_SLOGAN}  ·  ${profile.businessPhone}`
    : BRAND_SLOGAN;
  doc.text(sub, pageW / 2, 44.5, { align: 'center' });

  // Sub-header row
  let y = headerH + 10;
  doc.setTextColor(113, 113, 122);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('COMPROBANTE DE PEDIDO', padX, y);
  doc.setFont('helvetica', 'normal');
  doc.text(formatDateShort(sale.saleDate), rightX, y, { align: 'right' });

  y += 3.5;
  doc.setDrawColor(228, 228, 231);
  doc.setLineWidth(0.3);
  doc.line(padX, y, rightX, y);

  // Detail rows with graceful text wrapping
  const drawRow = (label: string, value: string, rgb: [number, number, number] = [9, 9, 11], bold = false) => {
    y += 7.5;
    doc.setTextColor(82, 82, 91);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(label, padX, y);

    doc.setTextColor(rgb[0], rgb[1], rgb[2]);
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    const wrapped = doc.splitTextToSize(value, pageW - padX * 2 - 34) as string[];
    doc.text(wrapped, rightX, y, { align: 'right' });
    if (wrapped.length > 1) {
      y += (wrapped.length - 1) * 4.5;
    }
  };

  drawRow('Cliente', sale.clientName, [9, 9, 11], true);
  drawRow('Producto', sale.productName, [9, 9, 11], true);
  drawRow('Categoría', SALE_CATEGORY_LABELS[sale.category]);
  if (sale.details) {
    drawRow('Detalles', sale.details);
  }
  drawRow(
    'Estado',
    sale.status === 'entregado' ? 'Entregado' : 'Pendiente',
    sale.status === 'entregado' ? [21, 128, 61] : [180, 83, 9],
    true
  );

  // Totals box
  y += 8;
  const boxH = 34;
  doc.setFillColor(244, 244, 246);
  doc.setDrawColor(228, 228, 231);
  doc.roundedRect(padX, y, pageW - padX * 2, boxH, 2.5, 2.5, 'FD');

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(82, 82, 91);
  doc.text('Total del pedido', padX + 5, y + 8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(9, 9, 11);
  doc.text(formatMoney(sale.salePrice, cur), rightX - 5, y + 8.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(82, 82, 91);
  doc.text('Pagado / abonado', padX + 5, y + 16.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(21, 128, 61);
  doc.text(formatMoney(sale.amountPaid, cur), rightX - 5, y + 16.5, { align: 'right' });

  doc.setDrawColor(212, 212, 216);
  doc.line(padX + 5, y + 21, rightX - 5, y + 21);

  doc.setFontSize(10.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(9, 9, 11);
  doc.text('Saldo pendiente', padX + 5, y + 28.5);
  if (sale.balanceDue > 0) {
    doc.setTextColor(180, 83, 9);
  } else {
    doc.setTextColor(21, 128, 61);
  }
  doc.text(formatMoney(sale.balanceDue, cur), rightX - 5, y + 28.5, { align: 'right' });

  y += boxH;

  // Payments list (up to remaining page space)
  if (payments.length > 0) {
    y += 10;
    doc.setTextColor(9, 9, 11);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('Historial de abonos', padX, y);

    doc.setFontSize(8.5);
    for (const p of payments) {
      if (y > pageH - 28) {
        doc.addPage();
        y = 18;
      }
      y += 6.5;
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(82, 82, 91);
      doc.text(`${formatDateShort(p.paymentDate)}  ·  ${PAYMENT_METHOD_LABELS[p.method]}`, padX, y);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(9, 9, 11);
      doc.text(formatMoney(p.amount, cur), rightX, y, { align: 'right' });
    }
  }

  // Footer
  const footerText = profile.receiptFooter || `${BRAND_SLOGAN} · Gracias por tu compra.`;
  doc.setTextColor(113, 113, 122);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  const footerLines = doc.splitTextToSize(footerText, pageW - padX * 2) as string[];
  doc.text(footerLines, pageW / 2, pageH - 12, { align: 'center' });

  return doc.output('blob');
}

export function ReceiptModal({ open, uid, sale, profile, onClose }: ReceiptModalProps) {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [copied, setCopied] = useState(false);
  const [busyAction, setBusyAction] = useState<'pdf' | 'png' | null>(null);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (!open || !sale) return;
    setCopied(false);
    setFeedback('');
    fetchSalePayments(uid, sale.id)
      .then(setPayments)
      .catch(() => setPayments([]));
  }, [open, sale, uid]);

  if (!open || !sale) return null;

  const cur = profile.currency || 'COP';
  const message = buildReceiptMessage(sale, payments, profile);
  const waUrl = buildWhatsAppUrl(sale.clientPhone, message);
  const baseFilename = `comprobante_nexo_${safeClientSlug(sale.clientName)}_${sale.saleDate}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setFeedback('');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = message;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  const handlePdf = async () => {
    setBusyAction('pdf');
    setFeedback('');
    try {
      const blob = await buildReceiptPdfBlob(sale, payments, profile);
      const outcome = await shareOrDownloadBlob(
        blob,
        `${baseFilename}.pdf`,
        `Comprobante ${getDisplayBusinessName(profile.businessName)}`,
        true
      );
      if (outcome === 'downloaded') {
        setFeedback('PDF descargado con éxito.');
      }
    } catch {
      setFeedback('No se pudo generar el PDF. Inténtalo de nuevo.');
    } finally {
      setBusyAction(null);
    }
  };

  const handlePng = async () => {
    setBusyAction('png');
    setFeedback('');
    try {
      const blob = await buildReceiptPngBlob(sale, payments, profile);
      if (!blob) throw new Error('no blob');
      const outcome = await shareOrDownloadBlob(
        blob,
        `${baseFilename}.png`,
        `Comprobante ${getDisplayBusinessName(profile.businessName)}`,
        true
      );
      if (outcome === 'downloaded') {
        setFeedback('Imagen PNG descargada con éxito.');
      }
    } catch {
      setFeedback('No se pudo generar la imagen. Inténtalo de nuevo.');
    } finally {
      setBusyAction(null);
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
          {/* Receipt preview WITH NEXO STORE logo */}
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

          {feedback && (
            <p className="mt-3 text-center text-xs font-medium text-emerald-700">{feedback}</p>
          )}

          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handlePdf}
              className="col-span-2 py-2.5 px-4 bg-violet-700 text-white text-sm font-semibold rounded-lg hover:bg-violet-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
            >
              <FileText className="w-4 h-4" />
              {busyAction === 'pdf' ? 'Generando PDF...' : 'Compartir / descargar PDF con logo'}
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={handlePng}
              className="col-span-2 py-2.5 px-4 bg-zinc-950 text-white text-sm font-semibold rounded-lg hover:bg-zinc-800 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              {busyAction === 'png' ? 'Generando imagen...' : 'Compartir / descargar imagen (PNG)'}
            </button>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="py-2 px-3 text-xs font-semibold text-zinc-800 bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 transition-colors flex items-center justify-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              Texto WhatsApp
            </a>
            <button
              type="button"
              onClick={handleCopy}
              className="py-2 px-3 text-xs font-semibold text-zinc-800 bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 transition-colors flex items-center justify-center gap-1.5"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copiado' : 'Copiar texto'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
