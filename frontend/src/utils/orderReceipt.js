// frontend/src/utils/orderReceipt.js
// Generates and downloads a genuine, valid PDF order receipt/invoice using jsPDF + jspdf-autotable.
// Dynamically imported so it adds 0 KB to the initial storefront bundle.

import clothmartLogo from '../assets/clothmart-logo.png';

function formatCurrency(amount) {
  return `BDT ${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

function loadImageAsDataUrl(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || 128;
        canvas.height = img.naturalHeight || 128;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function downloadOrderReceipt({ order, snapshot = null }) {
  if (!order) {
    throw new Error('Order information is unavailable for receipt generation.');
  }

  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;

  const orderId = order.id ?? snapshot?.orderId ?? 'ORDER';
  const createdAt = order.createdAt ? new Date(order.createdAt) : new Date();
  const formattedDate = createdAt.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const addr = order.shippingAddress || snapshot?.shippingAddress || {};
  const addressParts = [
    addr.street,
    addr.area || addr.city,
    addr.district,
    addr.division && addr.division !== addr.district ? addr.division : '',
    addr.postalCode,
  ].filter(Boolean);
  const fullAddress = addressParts.join(', ') || '—';

  const orderType = String(order.orderType || snapshot?.orderType || 'RETAIL').toUpperCase();
  const paymentMethod = String(order.paymentMethod || snapshot?.paymentMethod || 'CASH_ON_DELIVERY')
    .replace(/_/g, ' ');
  const paymentStatus = String(order.paymentStatus || 'PENDING').replace(/_/g, ' ');
  const notes = order.notes || snapshot?.notes || '';

  const rawItems =
    Array.isArray(order.items) && order.items.length > 0
      ? order.items.map((item) => {
          const name = item.productName || item.name || item.variant?.product?.name || 'Product';
          const size = item.size || item.variant?.size || '';
          const color = item.color || item.variant?.color || '';
          const qty = Number(item.quantity || 1);
          const unitPrice = Number(item.unitPrice ?? item.price ?? 0);
          return { name, size, color, qty, unitPrice, lineTotal: qty * unitPrice };
        })
      : Array.isArray(snapshot?.items)
      ? snapshot.items.map((item) => {
          const qty = Number(item.quantity || 1);
          const unitPrice = Number(item.price || 0);
          return {
            name: item.name || 'Product',
            size: item.size || '',
            color: item.color || '',
            qty,
            unitPrice,
            lineTotal: qty * unitPrice,
          };
        })
      : [];

  const subtotal =
    addr.itemsSubtotal !== undefined
      ? Number(addr.itemsSubtotal)
      : snapshot?.subtotal !== undefined
      ? Number(snapshot.subtotal)
      : rawItems.reduce((sum, i) => sum + i.lineTotal, 0);
  const discount = Number(order.discountAmount ?? addr.discountAmount ?? snapshot?.discount ?? 0);
  const deliveryFee = Number(order.deliveryCharge ?? addr.deliveryCharge ?? snapshot?.deliveryFee ?? 0);
  const deliveryZoneLabel =
    addr.deliveryZoneLabel ||
    (addr.deliveryZone === 'INSIDE_DHAKA'
      ? 'Inside Dhaka'
      : addr.deliveryZone === 'OUTSIDE_DHAKA'
      ? 'Outside Dhaka'
      : '');
  const totalAmount = Number(order.totalAmount ?? Math.max(0, subtotal - discount) + deliveryFee);

  // ── Header with Brand Logo & Order Meta ──
  const logoDataUrl = await loadImageAsDataUrl(clothmartLogo);
  let brandTextX = margin;
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', margin, 12, 16, 16);
      brandTextX = margin + 19;
    } catch {
      brandTextX = margin;
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(234, 106, 26); // ClothMart Orange
  doc.text('Cloth', brandTextX, 21);
  const clothWidth = doc.getTextWidth('Cloth');
  doc.setTextColor(30, 79, 145); // ClothMart Blue
  doc.text('Mart', brandTextX + clothWidth, 21);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(107, 114, 128);
  doc.text('Official Order Receipt / Invoice', brandTextX, 26.5);

  // Right-aligned Order Metadata
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(17, 24, 39);
  doc.text(`Order #${orderId}`, pageWidth - margin, 17, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(75, 85, 99);
  doc.text(`Placed: ${formattedDate}`, pageWidth - margin, 22.5, { align: 'right' });
  doc.text(`Channel: ${orderType}`, pageWidth - margin, 27.5, { align: 'right' });

  // Divider
  doc.setDrawColor(229, 231, 235);
  doc.setLineWidth(0.5);
  doc.line(margin, 33, pageWidth - margin, 33);

  // ── Customer & Delivery Info Cards ──
  const boxY = 39;
  const colGap = 6;
  const colWidth = (contentWidth - colGap) / 2;

  doc.setFillColor(249, 250, 251);
  doc.setDrawColor(229, 231, 235);
  doc.roundedRect(margin, boxY, colWidth, 30, 2, 2, 'FD');
  doc.roundedRect(margin + colWidth + colGap, boxY, colWidth, 30, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(107, 114, 128);
  doc.text('CUSTOMER DETAILS', margin + 4, boxY + 6);
  doc.text('DELIVERY & PAYMENT', margin + colWidth + colGap + 4, boxY + 6);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(17, 24, 39);
  doc.text(String(addr.fullName || 'Customer'), margin + 4, boxY + 12.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(55, 65, 81);
  doc.text(`Phone: ${addr.phone || '—'}`, margin + 4, boxY + 18.5);
  if (addr.email) {
    doc.text(`Email: ${addr.email}`, margin + 4, boxY + 24);
  }

  const rightX = margin + colWidth + colGap + 4;
  const addressLines = doc.splitTextToSize(fullAddress, colWidth - 8);
  doc.text(addressLines.slice(0, 2), rightX, boxY + 12.5);
  doc.text(`Payment: ${paymentMethod} (${paymentStatus})`, rightX, boxY + 24);

  let currentY = boxY + 37;

  if (notes) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(75, 85, 99);
    doc.text('Delivery Note:', margin, currentY);
    doc.setFont('helvetica', 'normal');
    const noteLines = doc.splitTextToSize(String(notes), contentWidth - 28);
    doc.text(noteLines, margin + 24, currentY);
    currentY += Math.max(6, noteLines.length * 4.5) + 3;
  }

  // ── Ordered Items Table ──
  const tableRows = rawItems.length
    ? rawItems.map((item) => {
        const variantParts = [
          item.size ? `Size: ${item.size}` : '',
          item.color ? `Color: ${item.color}` : '',
        ].filter(Boolean);
        const label = variantParts.length > 0 ? `${item.name}\n${variantParts.join(' · ')}` : item.name;
        return [
          label,
          String(item.qty),
          formatCurrency(item.unitPrice),
          formatCurrency(item.lineTotal),
        ];
      })
    : [[`Items recorded under order #${orderId}`, '—', '—', formatCurrency(totalAmount)]];

  autoTable(doc, {
    startY: currentY,
    head: [['Product', 'Qty', 'Unit Price', 'Subtotal']],
    body: tableRows,
    theme: 'grid',
    margin: { left: margin, right: margin },
    headStyles: {
      fillColor: [30, 79, 145],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
      halign: 'left',
    },
    columnStyles: {
      0: { cellWidth: 'auto', textColor: [17, 24, 39] },
      1: { cellWidth: 18, halign: 'center' },
      2: { cellWidth: 34, halign: 'right' },
      3: { cellWidth: 36, halign: 'right', fontStyle: 'bold' },
    },
    styles: {
      fontSize: 9,
      cellPadding: 3.5,
      lineColor: [229, 231, 235],
      lineWidth: 0.25,
    },
    alternateRowStyles: {
      fillColor: [249, 250, 251],
    },
  });

  // ── Totals Block ──
  let totalsY = (doc.lastAutoTable?.finalY || currentY + 20) + 8;
  const labelX = pageWidth - margin - 68;
  const valueX = pageWidth - margin;

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(75, 85, 99);
  doc.text('Subtotal', labelX, totalsY);
  doc.text(formatCurrency(subtotal), valueX, totalsY, { align: 'right' });
  totalsY += 6;

  if (discount > 0) {
    doc.setTextColor(4, 120, 87);
    const discLabel = snapshot?.couponCode ? `Discount (${snapshot.couponCode})` : 'Discount';
    doc.text(discLabel, labelX, totalsY);
    doc.text(`-${formatCurrency(discount)}`, valueX, totalsY, { align: 'right' });
    totalsY += 6;
  }

  doc.setTextColor(75, 85, 99);
  doc.text(deliveryZoneLabel ? `Delivery Charge (${deliveryZoneLabel})` : 'Delivery Charge', labelX, totalsY);
  doc.text(deliveryFee === 0 ? 'Free (BDT 0)' : formatCurrency(deliveryFee), valueX, totalsY, { align: 'right' });
  totalsY += 4;

  doc.setDrawColor(17, 24, 39);
  doc.setLineWidth(0.5);
  doc.line(labelX, totalsY, valueX, totalsY);
  totalsY += 6.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(17, 24, 39);
  doc.text('Total Payable', labelX, totalsY);
  doc.setTextColor(30, 79, 145);
  doc.text(formatCurrency(totalAmount), valueX, totalsY, { align: 'right' });

  // ── Footer ──
  const footerY = doc.internal.pageSize.getHeight() - 16;
  doc.setDrawColor(229, 231, 235);
  doc.setLineWidth(0.3);
  doc.line(margin, footerY - 5, pageWidth - margin, footerY - 5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(107, 114, 128);
  doc.text(
    'Thank you for shopping with ClothMart!  |  Support: 01516520790  |  clothmartshopping@gmail.com',
    pageWidth / 2,
    footerY,
    { align: 'center' }
  );
  doc.text(
    'This is a computer-generated receipt.',
    pageWidth / 2,
    footerY + 4.5,
    { align: 'center' }
  );

  doc.save(`ClothMart-Receipt-${orderId}.pdf`);
}
