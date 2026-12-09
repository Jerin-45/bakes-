import { getDownloadURL, ref } from 'firebase/storage';
import { formatCurrency } from '@shared/lib/formatters';
import { formatOrderStatus, formatPaymentStatus } from '@shared/lib/orderStatus';
import { storage } from '@shared/lib/firebase';

export interface PrintableOrderData {
  orderNumber: string;
  status: string;
  fulfillmentType: 'delivery' | 'pickup';
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  whatsappNumber: string | null;
  addressSummary: string | null;
  preferredDeliveryDate: string | null;
  deliveryTimeSlot: string | null;
  paymentMethod: string;
  paymentStatus: string;
  refundStatus?: string;
  refundAmount?: number;
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  totalAmount: number;
  customerNote: string | null;
  cancellationReason?: string | null;
  createdAt: string;
  invoiceStoragePath?: string | null;
  items: Array<{
    productName: string;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }>;
  history?: Array<{
    status: string;
    note: string | null;
    createdAt: string;
  }>;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildOrderInvoiceHtml(order: PrintableOrderData): string {
  const itemRows = order.items
    .map(
      (item) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid #E9E1D6;">${escapeHtml(item.productName)}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #E9E1D6;text-align:center;">${item.quantity}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #E9E1D6;text-align:right;">${escapeHtml(formatCurrency(item.unitPrice))}</td>
        <td style="padding:10px 12px;border-bottom:1px solid #E9E1D6;text-align:right;font-weight:600;">${escapeHtml(formatCurrency(item.lineTotal))}</td>
      </tr>`
    )
    .join('');

  const historyRows = (order.history ?? [])
    .map(
      (h) => `
      <li style="margin-bottom:4px;">
        <strong>${escapeHtml(formatOrderStatus(h.status))}</strong> —
        ${escapeHtml(new Date(h.createdAt).toLocaleString('en-IN'))}
        ${h.note ? `(${escapeHtml(h.note)})` : ''}
      </li>`
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Invoice ${escapeHtml(order.orderNumber)} — The Sweet Fix – Home Bakes</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; background:#FAF7F2; color:#3B2A20; margin:0; padding:32px; }
    .sheet { max-width:760px; margin:0 auto; background:#FFFFFF; border:1px solid #E9E1D6; border-radius:16px; padding:32px; }
    .header { display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #E9E1D6; padding-bottom:20px; margin-bottom:24px; }
    h1 { margin:0; font-size:24px; color:#3B2A20; }
    .badge { display:inline-block; background:#9C7650; color:#111111; padding:4px 12px; border-radius:999px; font-size:12px; font-weight:600; }
    .grid { display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:24px; font-size:13px; }
    .box { background:#FAF7F2; border:1px solid #E9E1D6; border-radius:12px; padding:14px; }
    table { width:100%; border-collapse:collapse; font-size:13px; margin-bottom:20px; }
    th { background:#E9E1D6; color:#3B2A20; text-align:left; padding:10px 12px; font-size:11px; text-transform:uppercase; letter-spacing:0.06em; }
    .totals { max-width:300px; margin-left:auto; font-size:13px; }
    .totals-row { display:flex; justify-content:space-between; padding:6px 0; }
    .totals-final { border-top:2px solid #3B2A20; margin-top:6px; padding-top:10px; font-size:16px; font-weight:700; }
    @media print { body { background:#FFFFFF; padding:0; } .sheet { border:none; padding:16px; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <h1>The Sweet Fix – Home Bakes</h1>
        <p style="margin:4px 0 0;font-size:12px;color:#9C7650;">Happiness in Every Bite · Order Invoice</p>
      </div>
      <div style="text-align:right;">
        <div style="font-size:18px;font-weight:700;">${escapeHtml(order.orderNumber)}</div>
        <div style="font-size:12px;margin:4px 0;">${escapeHtml(new Date(order.createdAt).toLocaleString('en-IN'))}</div>
        <span class="badge">${escapeHtml(formatOrderStatus(order.status))}</span>
      </div>
    </div>

    <div class="grid">
      <div class="box">
        <div style="font-size:11px;text-transform:uppercase;color:#9C7650;font-weight:700;margin-bottom:6px;">Customer &amp; Fulfillment</div>
        <div><strong>${escapeHtml(order.customerName)}</strong></div>
        <div>Email: ${escapeHtml(order.customerEmail)}</div>
        ${order.customerPhone ? `<div>Mobile: ${escapeHtml(order.customerPhone)}</div>` : ''}
        ${order.whatsappNumber ? `<div>WhatsApp: ${escapeHtml(order.whatsappNumber)}</div>` : ''}
        <div style="margin-top:6px;">Mode: <strong>${order.fulfillmentType === 'pickup' ? 'Self-Pickup' : 'Home Delivery'}</strong></div>
        ${order.addressSummary ? `<div>Address: ${escapeHtml(order.addressSummary)}</div>` : ''}
      </div>
      <div class="box">
        <div style="font-size:11px;text-transform:uppercase;color:#9C7650;font-weight:700;margin-bottom:6px;">Bake Slot &amp; Payment</div>
        <div>Date: <strong>${escapeHtml(order.preferredDeliveryDate ?? 'TBD')}</strong></div>
        <div>Time Slot: ${escapeHtml(order.deliveryTimeSlot ?? 'Standard')}</div>
        <div style="margin-top:6px;">Method: ${order.paymentMethod === 'offline_test' ? 'Offline (Test Mode)' : 'Online'}</div>
        <div>Payment Status: <strong>${escapeHtml(formatPaymentStatus(order.paymentStatus))}</strong></div>
        ${order.refundStatus && order.refundStatus !== 'none' ? `<div>Refund: ${escapeHtml(order.refundStatus)} (${escapeHtml(formatCurrency(order.refundAmount ?? 0))})</div>` : ''}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Item</th>
          <th style="text-align:center;">Qty</th>
          <th style="text-align:right;">Unit Price</th>
          <th style="text-align:right;">Line Total</th>
        </tr>
      </thead>
      <tbody>${itemRows}</tbody>
    </table>

    <div class="totals">
      <div class="totals-row"><span>Subtotal</span><span>${escapeHtml(formatCurrency(order.subtotal))}</span></div>
      ${order.discountAmount > 0 ? `<div class="totals-row" style="color:#9C7650;"><span>Discount</span><span>- ${escapeHtml(formatCurrency(order.discountAmount))}</span></div>` : ''}
      <div class="totals-row"><span>Delivery Fee</span><span>${order.deliveryFee > 0 ? escapeHtml(formatCurrency(order.deliveryFee)) : 'Free'}</span></div>
      <div class="totals-row totals-final"><span>Total</span><span>${escapeHtml(formatCurrency(order.totalAmount))}</span></div>
    </div>

    ${order.customerNote ? `<p style="margin-top:20px;font-size:12px;"><strong>Special Instructions:</strong> ${escapeHtml(order.customerNote)}</p>` : ''}
    ${order.cancellationReason ? `<p style="margin-top:8px;font-size:12px;"><strong>Cancellation Reason:</strong> ${escapeHtml(order.cancellationReason)}</p>` : ''}

    ${historyRows ? `<div style="margin-top:24px;border-top:1px solid #E9E1D6;padding-top:14px;font-size:12px;"><strong>Order Status History</strong><ul style="padding-left:18px;margin-top:6px;">${historyRows}</ul></div>` : ''}
  </div>
</body>
</html>`;
}

export async function downloadOrderInvoice(order: PrintableOrderData): Promise<void> {
  // If a stored PDF invoice exists in Firebase Storage, download via download URL
  if (order.invoiceStoragePath && storage) {
    try {
      const url = await getDownloadURL(ref(storage, order.invoiceStoragePath));
      if (url) {
        window.open(url, '_blank', 'noopener,noreferrer');
        return;
      }
    } catch {
      // Fallback to client-side invoice HTML download
    }
  }

  const html = buildOrderInvoiceHtml(order);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Invoice-${order.orderNumber}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function printOrderSheet(order: PrintableOrderData): void {
  const html = buildOrderInvoiceHtml(order);
  const win = window.open('', '_blank', 'width=840,height=900');
  if (!win) {
    window.print();
    return;
  }
  win.document.write(html);
  win.document.close();
  win.focus();
  window.setTimeout(() => {
    win.print();
  }, 250);
}
