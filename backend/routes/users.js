const express = require('express');
const bcrypt = require('bcryptjs');
const supabase = require('../db');
const { requireLogin, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireLogin, requireAdmin, async (req, res) => {
  const { data, error } = await supabase
    .from('users').select('id, username, name, role').order('id');
  if (error) return res.status(500).json({ success: false, message: error.message });
  res.json(data);
});

router.post('/', requireLogin, requireAdmin, async (req, res) => {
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

router.post('/:id/reset-password', requireLogin, requireAdmin, async (req, res) => {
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

module.exports = router;