require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const supabase = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

function makeToken(user) {
  return jwt.sign(
    { id: user.id, username: user.username, name: user.name, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '8h' }
  );
}

function requireLogin(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) {
    return res.status(401).json({ success: false, message: 'Please sign in first.' });
  }
  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch (err) {
    res.status(401).json({ success: false, message: 'Session expired. Please sign in again.' });
  }
}

function requireAdmin(req, res, next) {
  if (req.user.role !== 'Admin') {
    return res.status(403).json({ success: false, message: 'Admins only.' });
  }
  next();
}

app.get('/api/test', (req, res) => {
  res.json({ success: true, message: 'Restova frontend is connected to backend!' });
});

app.post('/api/login', async (req, res) => {
  const username = String(req.body.username || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!username || !password) {
    return res.status(400).json({ success: false, message: 'Enter your username and password.' });
  }

  const { data: user, error } = await supabase
    .from('users').select('*').eq('username', username).maybeSingle();
  if (error) return res.status(500).json({ success: false, message: error.message });

  const ok = user && await bcrypt.compare(password, user.password_hash);
  if (!ok) {
    return res.status(401).json({ success: false, message: 'Incorrect username or password.' });
  }

  res.json({
    success: true,
    token: makeToken(user),
    user: { id: user.id, username: user.username, name: user.name, role: user.role }
  });
});

app.get('/api/users', requireLogin, requireAdmin, async (req, res) => {
  const { data, error } = await supabase
    .from('users').select('id, username, name, role').order('id');
  if (error) return res.status(500).json({ success: false, message: error.message });
  res.json(data);
});

app.post('/api/users', requireLogin, requireAdmin, async (req, res) => {
  const username = String(req.body.username || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const name = String(req.body.name || '').trim();

  if (!/^[a-z0-9]{4,20}$/.test(username)) {
    return res.status(400).json({ success: false, message: 'Username must be 4 to 20 letters or numbers.' });
  }
  if (password.length < 8) {
    return res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
  }
  if (!name) {
    return res.status(400).json({ success: false, message: 'Enter the full name.' });
  }

  const { data: existing, error: checkError } = await supabase
    .from('users').select('id').eq('username', username).maybeSingle();
  if (checkError) return res.status(500).json({ success: false, message: checkError.message });
  if (existing) {
    return res.status(409).json({ success: false, message: 'That username is already taken.' });
  }

  const hash = await bcrypt.hash(password, 10);
  const { data, error } = await supabase
    .from('users')
    .insert({ username, password_hash: hash, name, role: 'Cashier' })
    .select('id, username, name, role')
    .single();
  if (error) return res.status(500).json({ success: false, message: error.message });

  res.status(201).json({ success: true, user: data });
});

app.post('/api/users/:id/reset-password', requireLogin, requireAdmin, async (req, res) => {
  const password = String(req.body.password || '');
  if (password.length < 8) {
    return res.status(400).json({ success: false, message: 'Password must be at least 8 characters.' });
  }

  const hash = await bcrypt.hash(password, 10);
  const { data, error } = await supabase
    .from('users').update({ password_hash: hash }).eq('id', req.params.id).select('id').maybeSingle();
  if (error) return res.status(500).json({ success: false, message: error.message });
  if (!data) return res.status(404).json({ success: false, message: 'User not found.' });

  res.json({ success: true });
});

app.get('/api/categories', requireLogin, async (req, res) => {
  const { data, error } = await supabase.from('categories').select('*').order('id');
  if (error) return res.status(500).json({ success: false, message: error.message });
  res.json(data);
});

app.post('/api/categories', requireLogin, requireAdmin, async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) {
    return res.status(400).json({ success: false, message: 'Enter a category name.' });
  }

  const { data, error } = await supabase
    .from('categories')
    .insert({ name })
    .select('*')
    .single();
  if (error && error.code == '23505') {
    return res.status(409).json({ success: false, message: 'That category already exists.' });
  }
  if (error) return res.status(500).json({ success: false, message: error.message });

  res.status(201).json(data);
});

app.get('/api/products', requireLogin, async (req, res) => {
  const { data, error } = await supabase.from('products').select('*').order('id');
  if (error) return res.status(500).json({ success: false, message: error.message });
  res.json(data);
});

app.post('/api/products', requireLogin, requireAdmin, async (req, res) => {
  const name = String(req.body.name || '').trim();
  const category = String(req.body.category || '').trim();
  const price = Number(req.body.price);
  const available = req.body.available !== false;

  if (!name || !category || !(price > 0)) {
    return res.status(400).json({ success: false, message: 'Enter a name, category, and a price above 0.' });
  }

  const { data, error } = await supabase
    .from('products')
    .insert({ name, category, price, available })
    .select('*')
    .single();
  if (error && error.code == '23505') {
    return res.status(409).json({ success: false, message: 'This product already exists in that category.' });
  }
  if (error) return res.status(500).json({ success: false, message: error.message });

  res.status(201).json(data);
});

app.put('/api/products/:id', requireLogin, requireAdmin, async (req, res) => {
  const updates = {};
  if (req.body.name !== undefined) updates.name = String(req.body.name).trim();
  if (req.body.category !== undefined) updates.category = String(req.body.category).trim();
  if (req.body.price !== undefined) updates.price = Number(req.body.price);
  if (req.body.available !== undefined) updates.available = Boolean(req.body.available);

  const { data, error } = await supabase
    .from('products').update(updates).eq('id', req.params.id).select('*').maybeSingle();
  if (error && error.code == '23505') {
    return res.status(409).json({ success: false, message: 'This product already exists in that category.' });
  }
  if (error) return res.status(500).json({ success: false, message: error.message });
  if (!data) return res.status(404).json({ success: false, message: 'Product not found.' });

  res.json(data);
});

app.delete('/api/products/:id', requireLogin, requireAdmin, async (req, res) => {
  const { error } = await supabase.from('products').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ success: false, message: error.message });

  res.json({ success: true });
});

app.post('/api/orders', requireLogin, async (req, res) => {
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

  res.status(201).json(order);
});

app.get('/api/orders', requireLogin, async (req, res) => {
  const { data: orders, error } = await supabase
    .from('orders').select('*, order_items(*)').order('id', { ascending: false });
  if (error) return res.status(500).json({ success: false, message: error.message });
  res.json(orders);
});

app.get('/api/expenses', requireLogin, async (req, res) => {
  const { data, error } = await supabase
    .from('expenses').select('*').order('date', { ascending: false }).order('id', { ascending: false });
  if (error) return res.status(500).json({ success: false, message: error.message });
  res.json(data);
});

app.post('/api/expenses', requireLogin, requireAdmin, async (req, res) => {
  const date = String(req.body.date || '');
  const category = String(req.body.category || '').trim();
  const description = String(req.body.description || '').trim();
  const amount = Number(req.body.amount);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !category || !description || !(amount > 0)) {
    return res.status(400).json({ success: false, message: 'Enter a valid date, category, description, and amount above 0.' });
  }

  const { data, error } = await supabase
    .from('expenses')
    .insert({ date, category, description, amount })
    .select('*')
    .single();
  if (error) return res.status(500).json({ success: false, message: error.message });

  res.status(201).json(data);
});

app.put('/api/expenses/:id', requireLogin, requireAdmin, async (req, res) => {
  const date = String(req.body.date || '');
  const category = String(req.body.category || '').trim();
  const description = String(req.body.description || '').trim();
  const amount = Number(req.body.amount);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !category || !description || !(amount > 0)) {
    return res.status(400).json({ success: false, message: 'Enter a valid date, category, description, and amount above 0.' });
  }

  const { data, error } = await supabase
    .from('expenses')
    .update({ date, category, description, amount })
    .eq('id', req.params.id)
    .select('*')
    .maybeSingle();
  if (error) return res.status(500).json({ success: false, message: error.message });
  if (!data) return res.status(404).json({ success: false, message: 'Expense not found.' });

  res.json(data);
});

app.delete('/api/expenses/:id', requireLogin, requireAdmin, async (req, res) => {
  const { error } = await supabase.from('expenses').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ success: false, message: error.message });

  res.json({ success: true });
});

app.get('/api/ingredients', requireLogin, async (req, res) => {
  const { data, error } = await supabase.from('ingredients').select('*').order('id');
  if (error) return res.status(500).json({ success: false, message: error.message });
  res.json(data);
});

app.post('/api/ingredients', requireLogin, requireAdmin, async (req, res) => {
  const name = String(req.body.name || '').trim();
  const unit = String(req.body.unit || '').trim();
  const qty = Number(req.body.qty);
  const min = Number(req.body.min);

  if (!name || !unit || !(qty >= 0) || !(min >= 0)) {
    return res.status(400).json({ success: false, message: 'Enter a name, unit, starting quantity, and low-stock level.' });
  }

  const { data, error } = await supabase
    .from('ingredients')
    .insert({ name, unit, qty, min_level: min })
    .select('*')
    .single();
  if (error && error.code == '23505') {
    return res.status(409).json({ success: false, message: 'That ingredient already exists.' });
  }
  if (error) return res.status(500).json({ success: false, message: error.message });

  if (qty > 0) {
    await supabase.from('stock_movements').insert({ ingredient_id: data.id, type: 'initial', qty: qty, note: 'Starting stock' });
  }

  res.status(201).json(data);
});

app.put('/api/ingredients/:id', requireLogin, requireAdmin, async (req, res) => {
  const name = String(req.body.name || '').trim();
  const min = Number(req.body.min);

  if (!name || !(min >= 0)) {
    return res.status(400).json({ success: false, message: 'Enter a name and a low-stock level of 0 or more.' });
  }

  const { data, error } = await supabase
    .from('ingredients')
    .update({ name: name, min_level: min })
    .eq('id', req.params.id)
    .select('*')
    .maybeSingle();
  if (error && error.code == '23505') {
    return res.status(409).json({ success: false, message: 'That ingredient already exists.' });
  }
  if (error) return res.status(500).json({ success: false, message: error.message });
  if (!data) return res.status(404).json({ success: false, message: 'Ingredient not found.' });

  res.json(data);
});

app.delete('/api/ingredients/:id', requireLogin, requireAdmin, async (req, res) => {
  const { error } = await supabase.from('ingredients').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ success: false, message: error.message });

  res.json({ success: true });
});

app.get('/api/stock-movements', requireLogin, async (req, res) => {
  const { data, error } = await supabase
    .from('stock_movements')
    .select('*, ingredients(name, unit)')
    .order('id', { ascending: false });
  if (error) return res.status(500).json({ success: false, message: error.message });
  res.json(data);
});

app.post('/api/stock-movements', requireLogin, async (req, res) => {
  const ingredientId = req.body.ingredientId;
  const type = String(req.body.type || '');
  const qty = Number(req.body.qty);
  const note = String(req.body.note || '').trim();

  if (type != 'in' && type != 'out') {
    return res.status(400).json({ success: false, message: 'Choose Stock In or Stock Out.' });
  }
  if (!(qty > 0)) {
    return res.status(400).json({ success: false, message: 'Quantity must be above 0.' });
  }

  const { data: ing, error: findError } = await supabase
    .from('ingredients').select('*').eq('id', ingredientId).maybeSingle();
  if (findError) return res.status(500).json({ success: false, message: findError.message });
  if (!ing) return res.status(404).json({ success: false, message: 'Ingredient not found.' });

  if (type == 'out' && qty > Number(ing.qty)) {
    return res.status(400).json({ success: false, message: 'Only ' + ing.qty + ' ' + ing.unit + ' available.' });
  }

  const newQty = Math.round((Number(ing.qty) + (type == 'in' ? qty : -qty)) * 100) / 100;
  const { error: updateError } = await supabase
    .from('ingredients').update({ qty: newQty }).eq('id', ing.id);
  if (updateError) return res.status(500).json({ success: false, message: updateError.message });

  const { data, error } = await supabase
    .from('stock_movements')
    .insert({ ingredient_id: ing.id, type: type, qty: qty, note: note })
    .select('*')
    .single();
  if (error) return res.status(500).json({ success: false, message: error.message });

  res.status(201).json({ success: true, newQty: newQty, movement: data });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Restova server running on port ${PORT}`);
  });
}

module.exports = app;