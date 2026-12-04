const express = require('express');
const supabase = require('../db');
const { requireLogin, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireLogin, async (req, res) => {
  const { data, error } = await supabase.from('ingredients').select('*').order('id');
  if (error) return res.status(500).json({ success: false, message: error.message });
  res.json(data);
});

router.post('/', requireLogin, requireAdmin, async (req, res) => {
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

router.put('/:id', requireLogin, requireAdmin, async (req, res) => {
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

router.delete('/:id', requireLogin, requireAdmin, async (req, res) => {
  const { error } = await supabase.from('ingredients').delete().eq('id', req.params.id);
  if (error) return res.status(500).json({ success: false, message: error.message });

  res.json({ success: true });
});

module.exports = router;