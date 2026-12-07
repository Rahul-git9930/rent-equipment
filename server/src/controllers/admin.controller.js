import User from '../models/User.js';
import Equipment from '../models/Equipment.js';
import Product from '../models/Product.js';
import Booking from '../models/Booking.js';
import Payment from '../models/Payment.js';
import Order from '../models/Order.js';
import PurchaseEnquiry from '../models/PurchaseEnquiry.js';
import { Labour, HiringRequest } from '../models/Community.js';
import { AppError } from '../utils/AppError.js';
import { createNotification } from '../services/notification.service.js';

const pagination = (query) => ({ page: Math.max(1, Number.parseInt(query.page, 10) || 1), limit: Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 25)) });
async function page(model, filter, req, populate = undefined) {
  const { page: p, limit } = pagination(req.query);
  const finder = populate ? model.find(filter).populate(populate) : model.find(filter);
  const [items, total] = await Promise.all([finder.sort({ createdAt: -1 }).skip((p - 1) * limit).limit(limit).lean(), model.countDocuments(filter)]);
  return { items, pagination: { page: p, limit, total, pages: Math.ceil(total / limit) } };
}
export async function overview(_req, res) {
  const [users, farmers, equipmentOwners, labour, equipment, products, bookings, orders, payments, pendingProducts, pendingEquipment, completedBookings, paid] = await Promise.all([
    User.countDocuments(), User.countDocuments({ role: 'farmer' }), User.countDocuments({ role: 'equipment_owner' }), Labour.countDocuments(), Equipment.countDocuments(), Product.countDocuments(), Booking.countDocuments(), Order.countDocuments(), Payment.countDocuments(), Product.countDocuments({ approvalStatus: 'pending' }), Equipment.countDocuments({ approvalStatus: 'pending' }), Booking.countDocuments({ status: 'completed' }), Payment.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: null, amount: { $sum: '$amount' } } }])
  ]);
  res.json({ status: 'ok', metrics: { users, farmers, equipmentOwners, labourWorkers: labour, equipmentListings: equipment, productListings: products, bookings, orders, payments, pendingApprovals: pendingProducts + pendingEquipment, completedRentals: completedBookings, platformRevenue: paid[0]?.amount || 0 } });
}
export async function users(req, res) {
  const filter = {};
  if (req.query.role && ['farmer', 'equipment_owner', 'labour_worker', 'admin'].includes(req.query.role)) filter.role = req.query.role;
  if (req.query.search) filter.$or = [{ fullName: new RegExp(req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }, { email: new RegExp(req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') }];
  res.json({ status: 'ok', ...(await page(User, filter, req, undefined)) });
}
export async function setUserStatus(req, res) {
  if (String(req.user._id) === req.params.id) throw new AppError('Administrators cannot block their own account.', 400);
  if (typeof req.body.isActive !== 'boolean') throw new AppError('isActive must be a boolean.', 400);
  const user = await User.findByIdAndUpdate(req.params.id, { isActive: req.body.isActive }, { new: true }).select('-password');
  if (!user) throw new AppError('User not found.', 404);
  res.json({ status: 'ok', user });
}
export async function adminEquipment(req, res) { res.json({ status: 'ok', ...(await page(Equipment, {}, req, 'owner')) }); }
export async function setEquipmentApproval(req, res) {
  if (!['approved', 'rejected'].includes(req.body.approvalStatus)) throw new AppError('Invalid approval status.', 400);
  const equipment = await Equipment.findByIdAndUpdate(req.params.id, { approvalStatus: req.body.approvalStatus }, { new: true });
  if (!equipment) throw new AppError('Equipment not found.', 404);
  await createNotification({ user: equipment.owner, type: `equipment_${equipment.approvalStatus}`, message: `Your ${equipment.name} equipment listing was ${equipment.approvalStatus}.`, resourceType: 'equipment', resourceId: equipment._id });
  res.json({ status: 'ok', equipment });
}
export async function bookings(req, res) { res.json({ status: 'ok', ...(await page(Booking, {}, req, [{ path: 'farmer', select: 'fullName' }, { path: 'owner', select: 'fullName' }, 'equipment'])) }); }
export async function payments(req, res) { res.json({ status: 'ok', ...(await page(Payment, {}, req, [{ path: 'farmer', select: 'fullName' }, { path: 'owner', select: 'fullName' }])) }); }
export async function reports(req, res) {
  const [enquiries, hiringRequests] = await Promise.all([page(PurchaseEnquiry, { status: 'closed' }, req), page(HiringRequest, { status: 'pending' }, req, ['farmer', 'labour'])]);
  res.json({ status: 'ok', complaints: [], closedEnquiries: enquiries, openHiringRequests: hiringRequests });
}
export async function analytics(_req, res) {
  const since = new Date(); since.setMonth(since.getMonth() - 11); since.setDate(1); since.setHours(0, 0, 0, 0);
  const [registrations, bookings, revenue, popularEquipment, productSales] = await Promise.all([
    User.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]),
    Booking.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]),
    Payment.aggregate([
      { $match: { status: 'paid', paidAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$paidAt' } }, amount: { $sum: '$amount' } } },
      { $sort: { _id: 1 } }
    ]),
    Booking.aggregate([{ $group: { _id: '$equipment', rentals: { $sum: 1 } } }, { $sort: { rentals: -1 } }, { $limit: 10 }, { $lookup: { from: 'equipment', localField: '_id', foreignField: '_id', as: 'equipment' } }]),
    Order.aggregate([{ $match: { status: 'completed' } }, { $group: { _id: '$product', orders: { $sum: 1 }, amount: { $sum: '$totalPrice' } } }, { $sort: { orders: -1 } }, { $limit: 10 }])
  ]);
  res.json({ status: 'ok', analytics: { registrations, bookings, revenue, popularEquipment, productSales } });
}
