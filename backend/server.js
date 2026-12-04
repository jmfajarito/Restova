require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const authRoutes = require('./routes/auth');
const usersRoutes = require('./routes/users');
const categoriesRoutes = require('./routes/categories');
const productsRoutes = require('./routes/products');
const ordersRoutes = require('./routes/orders');
const expensesRoutes = require('./routes/expenses');
const ingredientsRoutes = require('./routes/ingredients');
const stockRoutes = require('./routes/stock');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

app.get('/api/test', (req, res) => {
  res.json({ success: true, message: 'Restova frontend is connected to backend!' });
});

app.use('/api/login', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/categories', categoriesRoutes);
app.use('/api/products', productsRoutes);
app.use('/api/orders', ordersRoutes);
app.use('/api/expenses', expensesRoutes);
app.use('/api/ingredients', ingredientsRoutes);
app.use('/api/stock-movements', stockRoutes);

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Restova server running on port ${PORT}`);
  });
}

module.exports = app;