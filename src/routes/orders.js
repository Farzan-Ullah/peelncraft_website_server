import express from 'express';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import { protect, adminOnly } from '../middleware/auth.js';

const router = express.Router();

// Create order (user or guest allowed)
router.post('/', async (req, res) => {
  const { customer, items } = req.body;
  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: 'No items' });
  }
  // Calculate total and map products
  const ids = items.map(i => i.productId);
  const dbProducts = await Product.find({ _id: { $in: ids } });
  const dbMap = Object.fromEntries(dbProducts.map(p => [String(p._id), p]));
  const normItems = items.map(i => {
    const p = dbMap[i.productId];
    if (!p) throw new Error('Product missing');
    const qty = Math.max(1, i.quantity || 1);
    return { product: p._id, title: p.title, price: p.price, quantity: qty };
  });
  const total = normItems.reduce((s, i) => s + i.price * i.quantity, 0);
  const order = await Order.create({ user: req.user?._id, customer, items: normItems, total });
  res.status(201).json(order);
});

// User: my orders
router.get('/my', protect, async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort('-createdAt');
  res.json(orders);
});

// Admin: all orders
router.get('/', protect, adminOnly, async (req, res) => {
  const orders = await Order.find({}).sort('-createdAt');
  res.json(orders);
});

// Admin: update status
router.put('/:id/status', protect, adminOnly, async (req, res) => {
  const { status } = req.body;
  const o = await Order.findByIdAndUpdate(req.params.id, { status }, { new: true });
  if (!o) return res.status(404).json({ message: 'Not found' });
  res.json(o);
});

export default router;
