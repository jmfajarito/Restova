const express = require('express');
const supabase = require('../db');
const { requireLogin, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireLogin, async (req, res) => {
  const { data, error } = await supabase
    .from('expenses').select('*').order('date', { ascending: false }).order('id', { ascending: false });
  if (error) return res.status(500).json({ success: false, message: error.message });
  res.json(data);
});

router.post('/', requireLogin, requireAdmin, async (req, res) => {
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

router.put('/:id', requireLogin, requireAdmin, async (req, res) => {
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

router.delete('/:id', requireLogin, requireAdmin, async (req, res) => {
  const { error } = await supabase.from('expenses').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ success: false, message: error.message });

  res.json({ success: true });
});

module.exports = router;