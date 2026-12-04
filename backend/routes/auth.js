const express = require('express');
const bcrypt = require('bcryptjs');
const supabase = require('../db');
const { makeToken } = require('../utils/token');

const router = express.Router();

router.post('/', async (req, res) => {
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

module.exports = router;