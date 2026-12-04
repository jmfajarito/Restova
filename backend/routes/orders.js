const express = require('express');
const supabase = require('../db');
const { requireLogin } = require('../middleware/auth');
const { sendReceipt } = require('../utils/email');

const router = express.Router();

router.post('/', requireLogin, async (req, res) => {
  const customer = String(req.body.customer || '').trim() || 'Walk-in';
  const paymentMethod = String(req.body.paymentMethod || '').trim();
  const amountPaid = Number(req.body.amountPaid);
  const items = Array.isArray(req.body.items) ? req.body.items : [];

  if (items.length == 0) {
    return res.status(400).json({ success: false, message: 'Add at least one product.' });
  }
  if (!paymentMethod) {
    return res.status(400).json({ success: false, message: 'Choose a payment method.' });
  }

  const { data: products, error: productError } = await supabase
    .from('products').select('id, name, category, price, available');
  if (productError) return res.status(500).json({ success: false, message: productError.message });

  let total = 0;
  const lines = [];
  for (let i = 0; i < items.length; i++) {
    const quantity = Number(items[i].quantity);
    const product = products.find(p => p.id == items[i].productId);
    if (!product || !product.available) {
      return res.status(400).json({ success: false, message: 'One of the products is not available.' });
    }
    if (!(quantity >= 1) || quantity != Math.floor(quantity)) {
      return res.status(400).json({ success: false, message: 'Quantity must be a whole number of at least 1.' });
    }
    total += product.price * quantity;
    lines.push({ product_id: product.id, name: product.name, category: product.category, price: product.price, quantity });
  }
  total = Math.round(total * 100) / 100;

  if (!(amountPaid >= total)) {
    return res.status(400).json({ success: false, message: 'Amount paid must be at least the total.' });
  }

  const { data: order, error: orderError } = await supabase
    .from('orders')
    .insert({
      customer,
      payment_method: paymentMethod,
      amount_paid: amountPaid,
      total,
      change_amount: Math.round((amountPaid - total) * 100) / 100
    })
    .select('*')
    .single();
  if (orderError) return res.status(500).json({ success: false, message: orderError.message });

  const rows = lines.map(l => ({ ...l, order_id: order.id }));
  const { error: itemError } = await supabase.from('order_items').insert(rows);
  if (itemError) return res.status(500).json({ success: false, message: itemError.message });

  const receiptEmail = String(req.body.email || '').trim();
  await sendReceipt(receiptEmail, order, lines);

  res.status(201).json(order);
});

router.get('/', requireLogin, async (req, res) => {
  const { data: orders, error } = await supabase
    .from('orders').select('*, order_items(*)').order('id', { ascending: false });
  if (error) return res.status(500).json({ success: false, message: error.message });
  res.json(orders);
});

module.exports = router;