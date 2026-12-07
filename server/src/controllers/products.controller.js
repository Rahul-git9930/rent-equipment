import mongoose from 'mongoose';
import Product from '../models/Product.js';
import ProductCategory from '../models/ProductCategory.js';
import Order from '../models/Order.js';
import { AppError } from '../utils/AppError.js';
import { createNotification } from '../services/notification.service.js';

const validId = (id, label = 'ID') => { if (!mongoose.isValidObjectId(id)) throw new AppError(`Invalid ${label}.`, 400); };
const pageOptions = (query) => ({ page: Math.max(1, Number.parseInt(query.page, 10) || 1), limit: Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 12)) });
const paginated = async (model, query, page, limit, populate) => {
  const [items, total] = await Promise.all([
    (populate ? model.find(query).populate(populate) : model.find(query)).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    model.countDocuments(query)
  ]);
  return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
};

export async function listCategories(_req, res) {
  const defaults = ['Grains', 'Pulses', 'Vegetables', 'Fruits', 'Oilseeds', 'Spices', 'Other produce'];
  await ProductCategory.bulkWrite(defaults.map((name) => ({ updateOne: { filter: { name }, update: { $setOnInsert: { name, active: true } }, upsert: true } })), { ordered: false });
  res.json({ status: 'ok', categories: await ProductCategory.find({ active: true }).sort({ name: 1 }).lean() });
}

export async function createCategory(req, res) {
  const name = req.body.name.trim();
  if (await ProductCategory.exists({ name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') })) throw new AppError('A category with this name already exists.', 409);
  const category = await ProductCategory.create({ name, description: req.body.description });
  res.status(201).json({ status: 'ok', category });
}

export async function listProducts(req, res) {
  const { page, limit } = pageOptions(req.query);
  const query = { approvalStatus: 'approved', availability: true };
  if (req.query.category) { validId(req.query.category, 'category ID'); query.category = req.query.category; }
  if (req.query.unit && ['kg', 'quintal', 'ton'].includes(req.query.unit)) query.unit = req.query.unit;
  if (req.query.location?.trim()) query.$or = ['village', 'district', 'state'].map((field) => ({ [`location.${field}`]: new RegExp(req.query.location.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }));
  if (req.query.search?.trim()) {
    const re = new RegExp(req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const nameMatch = { $or: [{ name: re }, { localName: re }] };
    query.$and = query.$or ? [{ $or: query.$or }, nameMatch] : [nameMatch];
    delete query.$or;
  }
  const price = {};
  if (Number.isFinite(Number(req.query.minPrice))) price.$gte = Math.max(0, Number(req.query.minPrice));
  if (Number.isFinite(Number(req.query.maxPrice))) price.$lte = Math.max(0, Number(req.query.maxPrice));
  if (Object.keys(price).length) query.pricePerUnit = price;
  const result = await paginated(Product, query, page, limit, [{ path: 'category', select: 'name' }, { path: 'seller', select: 'fullName address' }]);
  res.json({ status: 'ok', ...result });
}

export async function getProduct(req, res) {
  validId(req.params.id, 'product ID');
  const product = await Product.findOne({ _id: req.params.id, approvalStatus: 'approved' }).populate('category', 'name').populate('seller', 'fullName phone address');
  if (!product) throw new AppError('Product not found.', 404);
  res.json({ status: 'ok', product });
}

export async function createProduct(req, res) {
  validId(req.body.category, 'category ID');
  if (!await ProductCategory.exists({ _id: req.body.category, active: true })) throw new AppError('Active product category not found.', 400);
  const product = await Product.create({ ...req.body, seller: req.user._id, approvalStatus: 'pending' });
  res.status(201).json({ status: 'ok', product });
}

export async function updateProduct(req, res) {
  validId(req.params.id, 'product ID');
  const product = await Product.findOne({ _id: req.params.id, seller: req.user._id });
  if (!product) throw new AppError('Product not found.', 404);
  if (req.body.category && !await ProductCategory.exists({ _id: req.body.category, active: true })) throw new AppError('Active product category not found.', 400);
  const fields = ['name', 'localName', 'category', 'description', 'images', 'quantity', 'unit', 'pricePerUnit', 'location', 'harvestDate', 'organic', 'availability'];
  for (const field of fields) if (req.body[field] !== undefined) product[field] = req.body[field];
  product.approvalStatus = 'pending';
  product.rejectionReason = undefined;
  await product.save();
  res.json({ status: 'ok', product });
}

export async function deleteProduct(req, res) {
  validId(req.params.id, 'product ID');
  const product = await Product.findOneAndUpdate({ _id: req.params.id, seller: req.user._id }, { availability: false }, { new: true });
  if (!product) throw new AppError('Product not found.', 404);
  res.json({ status: 'ok', product });
}

export async function createOrder(req, res) {
  validId(req.params.id, 'product ID');
  const product = await Product.findOne({ _id: req.params.id, approvalStatus: 'approved', availability: true });
  if (!product) throw new AppError('Product is unavailable.', 404);
  if (product.seller.equals(req.user._id)) throw new AppError('You cannot order your own product.', 400);
  const quantity = Number(req.body.quantity);
  if (!Number.isFinite(quantity) || quantity <= 0 || quantity > product.quantity) throw new AppError('Requested quantity is invalid or exceeds availability.', 400);
  const order = await Order.create({ product: product._id, buyer: req.user._id, seller: product.seller, quantity, unit: product.unit, pricePerUnit: product.pricePerUnit, totalPrice: quantity * product.pricePerUnit, note: req.body.note });
  await createNotification({ user: product.seller, type: 'product_order', message: `${req.user.fullName} placed an order for ${product.name}.`, resourceType: 'order', resourceId: order._id });
  res.status(201).json({ status: 'ok', order });
}

export async function listMyOrders(req, res) {
  const { page, limit } = pageOptions(req.query);
  res.json({ status: 'ok', ...(await paginated(Order, { buyer: req.user._id }, page, limit, [{ path: 'product', select: 'name images' }, { path: 'seller', select: 'fullName' }])) });
}

export async function listSellerOrders(req, res) {
  const { page, limit } = pageOptions(req.query);
  res.json({ status: 'ok', ...(await paginated(Order, { seller: req.user._id }, page, limit, [{ path: 'product', select: 'name images' }, { path: 'buyer', select: 'fullName' }])) });
}

export async function updateOrderStatus(req, res) {
  validId(req.params.id, 'order ID');
  const order = await Order.findOne({ _id: req.params.id, seller: req.user._id });
  if (!order) throw new AppError('Order not found.', 404);
  const transitions = { pending: ['accepted', 'rejected'], accepted: ['dispatched'], dispatched: ['completed'] };
  if (!transitions[order.status]?.includes(req.body.status)) throw new AppError(`Cannot change order from ${order.status} to ${req.body.status}.`, 400);
  if (req.body.status === 'accepted') {
    const inventory = await Product.updateOne({ _id: order.product, availability: true, quantity: { $gte: order.quantity } }, { $inc: { quantity: -order.quantity } });
    if (!inventory.modifiedCount) throw new AppError('Product inventory is no longer sufficient.', 409);
    await Product.updateOne({ _id: order.product, quantity: { $lte: 0 } }, { $set: { availability: false } });
  }
  order.status = req.body.status;
  await order.save();
  const product = await Product.findById(order.product).select('name');
  await createNotification({ user: order.buyer, type: `order_${order.status}`, message: `${req.user.fullName} updated your ${product?.name || 'produce'} order to ${order.status}.`, resourceType: 'order', resourceId: order._id });
  res.json({ status: 'ok', order });
}

export async function adminListProducts(req, res) {
  const { page, limit } = pageOptions(req.query);
  const query = {};
  if (['pending', 'approved', 'rejected'].includes(req.query.approvalStatus)) query.approvalStatus = req.query.approvalStatus;
  res.json({ status: 'ok', ...(await paginated(Product, query, page, limit, [{ path: 'category', select: 'name' }, { path: 'seller', select: 'fullName' }])) });
}

export async function approveProduct(req, res) {
  validId(req.params.id, 'product ID');
  if (!['approved', 'rejected'].includes(req.body.approvalStatus)) throw new AppError('Approval status must be approved or rejected.', 400);
  const product = await Product.findByIdAndUpdate(req.params.id, { approvalStatus: req.body.approvalStatus, rejectionReason: req.body.approvalStatus === 'rejected' ? req.body.rejectionReason : undefined }, { new: true, runValidators: true });
  if (!product) throw new AppError('Product not found.', 404);
  await createNotification({ user: product.seller, type: `product_${product.approvalStatus}`, message: `Your ${product.name} product listing was ${product.approvalStatus}.`, resourceType: 'product', resourceId: product._id });
  res.json({ status: 'ok', product });
}
