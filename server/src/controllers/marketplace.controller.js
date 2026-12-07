import Equipment from '../models/Equipment.js';
import PurchaseEnquiry from '../models/PurchaseEnquiry.js';
import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';
import { createNotification } from '../services/notification.service.js';

function escaped(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function enquiryView(enquiry) {
  return enquiry.toObject ? enquiry.toObject() : enquiry;
}

export async function listMarketplaceEquipment(request, response) {
  const { search, category, district, state, condition, minPrice, maxPrice, sort = 'newest', page = 1, limit = 12 } = request.query;
  const query = { status: 'active', availability: true, $and: [{ $or: [{ approvalStatus: 'approved' }, { approvalStatus: { $exists: false } }] }], saleStatus: 'available', listingType: { $in: ['sale', 'both'] } };
  if (category) query.category = category;
  if (district) query['location.district'] = new RegExp(`^${escaped(district)}$`, 'i');
  if (state) query['location.state'] = new RegExp(`^${escaped(state)}$`, 'i');
  if (condition) query.condition = condition;
  if (search?.trim()) { const pattern = new RegExp(escaped(search.trim()), 'i'); query.$or = [{ name: pattern }, { brand: pattern }, { model: pattern }, { description: pattern }]; }
  const price = {};
  if (minPrice !== undefined && Number.isFinite(Number(minPrice))) price.$gte = Math.max(Number(minPrice), 0);
  if (maxPrice !== undefined && Number.isFinite(Number(maxPrice))) price.$lte = Math.max(Number(maxPrice), 0);
  if (Object.keys(price).length) query.salePrice = price;
  const pageNumber = Math.max(Number.isFinite(Number(page)) ? Number(page) : 1, 1);
  const pageSize = Math.min(Math.max(Number.isFinite(Number(limit)) ? Number(limit) : 12, 1), 50);
  const sortMap = { newest: { createdAt: -1 }, oldest: { createdAt: 1 }, price_asc: { salePrice: 1 }, price_desc: { salePrice: -1 } };
  const [items, total] = await Promise.all([
    Equipment.find(query).populate('owner', 'fullName').sort(sortMap[sort] || sortMap.newest).skip((pageNumber - 1) * pageSize).limit(pageSize).lean(),
    Equipment.countDocuments(query)
  ]);
  response.json({ status: 'ok', items, pagination: { page: pageNumber, limit: pageSize, total, pages: Math.ceil(total / pageSize) } });
}

export async function getMarketplaceEquipment(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) throw new AppError('Invalid equipment ID.', 400);
  const equipment = await Equipment.findOne({ _id: request.params.id, status: 'active', availability: true, $or: [{ approvalStatus: 'approved' }, { approvalStatus: { $exists: false } }], saleStatus: 'available', listingType: { $in: ['sale', 'both'] } }).populate('owner', 'fullName email phone');
  if (!equipment) throw new AppError('Marketplace listing not found.', 404);
  response.json({ status: 'ok', equipment });
}

export async function updateSaleStatus(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) throw new AppError('Invalid equipment ID.', 400);
  if (!['available', 'sold'].includes(request.body.saleStatus)) throw new AppError('Sale status must be available or sold.', 400);
  const equipment = await Equipment.findOneAndUpdate({ _id: request.params.id, owner: request.user._id, listingType: { $in: ['sale', 'both'] } }, { saleStatus: request.body.saleStatus }, { new: true, runValidators: true });
  if (!equipment) throw new AppError('Sale listing not found.', 404);
  response.json({ status: 'ok', equipment });
}

export async function createEnquiry(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) throw new AppError('Invalid equipment ID.', 400);
  const equipment = await Equipment.findOne({ _id: request.params.id, status: 'active', saleStatus: 'available', listingType: { $in: ['sale', 'both'] } });
  if (!equipment) throw new AppError('Marketplace listing not found.', 404);
  if (equipment.owner.equals(request.user._id)) throw new AppError('You cannot enquire about your own listing.', 400);
  const enquiry = await PurchaseEnquiry.create({ buyer: request.user._id, seller: equipment.owner, equipment: equipment._id, message: request.body.message });
  await createNotification({ user: equipment.owner, type: 'equipment_enquiry', message: `${request.user.fullName} is interested in ${equipment.name}.`, resourceType: 'enquiry', resourceId: enquiry._id });
  await enquiry.populate([{ path: 'equipment', select: 'name salePrice' }, { path: 'seller', select: 'fullName email phone' }]);
  response.status(201).json({ status: 'ok', enquiry: enquiryView(enquiry) });
}

export async function listBuyerEnquiries(request, response) {
  const enquiries = await PurchaseEnquiry.find({ buyer: request.user._id }).populate([{ path: 'equipment', select: 'name salePrice images' }, { path: 'seller', select: 'fullName email phone' }]).sort({ createdAt: -1 }).lean();
  response.json({ status: 'ok', enquiries });
}

export async function listSellerEnquiries(request, response) {
  const enquiries = await PurchaseEnquiry.find({ seller: request.user._id }).populate([{ path: 'equipment', select: 'name salePrice images' }, { path: 'buyer', select: 'fullName email phone' }]).sort({ createdAt: -1 }).lean();
  response.json({ status: 'ok', enquiries });
}

export async function updateEnquiry(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) throw new AppError('Invalid enquiry ID.', 400);
  const enquiry = await PurchaseEnquiry.findOne({ _id: request.params.id, seller: request.user._id });
  if (!enquiry) throw new AppError('Enquiry not found.', 404);
  enquiry.status = request.body.status;
  if (request.body.sellerReply !== undefined) enquiry.sellerReply = request.body.sellerReply;
  await enquiry.save();
  await createNotification({ user: enquiry.buyer, type: `enquiry_${enquiry.status}`, message: `${request.user.fullName} updated your equipment enquiry to ${enquiry.status}.`, resourceType: 'enquiry', resourceId: enquiry._id });
  await enquiry.populate([{ path: 'equipment', select: 'name salePrice' }, { path: 'buyer', select: 'fullName email phone' }]);
  response.json({ status: 'ok', enquiry: enquiryView(enquiry) });
}
