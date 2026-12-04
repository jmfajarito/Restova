const express = require('express');
const supabase = require('../db');
const { requireLogin, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireLogin, async (req, res) => {
  const { data, error } = await supabase.from('products').select('*').order('id');
  if (error) return res.status(500).json({ success: false, message: error.message });
  res.json(data);
});

router.get('/:id', requireLogin, async (req, res) => {
  const { data, error } = await supabase
    .from('products').select('*').eq('id', req.params.id).maybeSingle();
  if (error) return res.status(500).json({ success: false, message: error.message });
  if (!data) return res.status(404).json({ success: false, message: 'Product not found.' });

  res.json(data);
});

router.post('/', requireLogin, requireAdmin, async (req, res) => {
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

router.put('/:id', requireLogin, requireAdmin, async (req, res) => {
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

router.delete('/:id', requireLogin, requireAdmin, async (req, res) => {
  const { error } = await supabase.from('products').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ success: false, message: error.message });

  res.status(204).send();
});

module.exports = router;