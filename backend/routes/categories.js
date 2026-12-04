const express = require('express');
const supabase = require('../db');
const { requireLogin, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireLogin, async (req, res) => {
  const { data, error } = await supabase.from('categories').select('*').order('id');
  if (error) return res.status(500).json({ success: false, message: error.message });
  res.json(data);
});

router.post('/', requireLogin, requireAdmin, async (req, res) => {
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

module.exports = router;