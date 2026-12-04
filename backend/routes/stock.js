const express = require('express');
const supabase = require('../db');
const { requireLogin } = require('../middleware/auth');
const { sendLowStockAlert } = require('../utils/email');

const router = express.Router();

router.get('/', requireLogin, async (req, res) => {
  const { data, error } = await supabase
    .from('stock_movements')
    .select('*, ingredients(name, unit)')
    .order('id', { ascending: false });
  if (error) return res.status(500).json({ success: false, message: error.message });
  res.json(data);
});

router.post('/', requireLogin, async (req, res) => {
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

  const minLevel = Number(ing.min_level);
  const wasAbove = Number(ing.qty) > minLevel;
  const nowLow = newQty <= minLevel;
  if (type == 'out' && wasAbove && nowLow) {
    const sent = await sendLowStockAlert(ing.name, newQty, ing.unit, minLevel);
    await supabase.from('alert_logs').insert({
      ingredient_id: ing.id,
      ingredient_name: ing.name,
      qty_left: newQty,
      min_level: minLevel,
      email_status: sent ? 'sent' : 'failed'
    });
  }

  res.status(201).json({ success: true, newQty: newQty, movement: data });
});

module.exports = router;
