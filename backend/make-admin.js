require('dotenv').config();
const bcrypt = require('bcryptjs');
const supabase = require('./db');

const username = String(process.argv[2] || '').trim().toLowerCase();
const password = String(process.argv[3] || '');
const name = String(process.argv[4] || '').trim();

async function run() {
  if (!username || password.length < 8 || !name) {
    console.log('Usage: node make-admin.js <username> <password 8+ chars> "<full name>"');
    return;
  }

  const { data: admins, error: checkError } = await supabase
    .from('users').select('id').eq('role', 'Admin').limit(1);
  if (checkError) {
    console.log('Error: ' + checkError.message);
    return;
  }
  if (admins.length > 0) {
    console.log('An Admin already exists. Nothing was created.');
    return;
  }

  const hash = await bcrypt.hash(password, 10);
  const { error } = await supabase
    .from('users').insert({ username, password_hash: hash, name, role: 'Admin' });
  if (error) {
    console.log('Error: ' + error.message);
    return;
  }
  console.log('Admin created: ' + username);
}

run();