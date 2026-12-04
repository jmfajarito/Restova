async function sendEmail(to, subject, html) {
  if (!process.env.RESEND_API_KEY || !to) {
    console.error('Email skipped: RESEND_API_KEY or recipient is missing.');
    return false;
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': 'Bearer ' + process.env.RESEND_API_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      from: 'Restova <onboarding@resend.dev>',
      to: [to],
      subject: subject,
      html: html
    })
  }).catch(err => ({ ok: false, status: 'network', text: async () => String(err) }));

  if (!res.ok) {
    console.error('Resend error:', res.status, await res.text());
  }
  return !!res.ok;
}

async function sendReceipt(toEmail, order, lines) {
  const rows = lines.map(l =>
    `<tr><td>${l.name}</td><td align="right">${l.quantity}</td><td align="right">₱${(l.price * l.quantity).toFixed(2)}</td></tr>`
  ).join('');

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto">
      <div style="background:#55150d;color:#fff;padding:18px;border-radius:10px;text-align:center">
        <div style="font-size:24px;font-weight:bold;letter-spacing:3px">RESTOVA</div>
        <div style="font-size:12px;margin-top:4px">Restaurant Sales and Performance Analytics</div>
      </div>
      <p style="margin:16px 0 10px">Thank you for your order! Here is your receipt.</p>
      <table width="100%" cellspacing="0" cellpadding="8" style="font-size:14px;border-collapse:collapse">
        <tr style="background:#f3e6d3"><th align="left">Item</th><th align="right">Qty</th><th align="right">Amount</th></tr>
        ${rows}
        <tr><td colspan="2"><b>Total</b></td><td align="right"><b>₱${Number(order.total).toFixed(2)}</b></td></tr>
        <tr><td colspan="2">Paid</td><td align="right">₱${Number(order.amount_paid).toFixed(2)}</td></tr>
        <tr><td colspan="2">Change</td><td align="right">₱${Number(order.change_amount).toFixed(2)}</td></tr>
      </table>
      <p style="font-size:12px;color:#888;text-align:center;margin-top:16px">Restova | Restaurant Management System</p>
    </div>`;

  return sendEmail(toEmail, 'Receipt for order #' + order.id, html);
}

async function sendLowStockAlert(name, qtyLeft, unit, minLevel) {
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:auto">
      <div style="background:#b3261e;color:#fff;padding:18px;border-radius:10px;text-align:center">
        <div style="font-size:22px;font-weight:bold;letter-spacing:2px">LOW STOCK ALERT</div>
        <div style="font-size:12px;margin-top:4px">Restova Inventory</div>
      </div>
      <p style="margin:16px 0 10px">The following ingredient has reached its low-stock level and needs restocking:</p>
      <table width="100%" cellspacing="0" cellpadding="8" style="font-size:14px;border-collapse:collapse">
        <tr><td><b>Ingredient</b></td><td align="right">${name}</td></tr>
        <tr><td><b>Quantity left</b></td><td align="right">${qtyLeft} ${unit}</td></tr>
        <tr><td><b>Low-stock level</b></td><td align="right">${minLevel} ${unit}</td></tr>
      </table>
      <p style="font-size:12px;color:#888;text-align:center;margin-top:16px">Restova | Restaurant Management System</p>
    </div>`;

  return sendEmail(process.env.ADMIN_ALERT_EMAIL, 'Low stock alert: ' + name, html);
}

module.exports = { sendReceipt, sendLowStockAlert };