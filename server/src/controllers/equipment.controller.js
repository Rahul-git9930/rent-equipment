import Equipment from '../models/Equipment.js';
import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';
import { removeUploadedFiles, removeUploadedUrls, uploadPath } from '../middleware/upload.js';

function parseJson(value, fallback) {
  if (typeof value !== 'string') return value || fallback;
  try { return JSON.parse(value); } catch { throw new AppError('Equipment location and rental rates must be valid JSON.', 400); }
}

function equipmentPayload(body) {
  const location = parseJson(body.location, {});
  const rentalRates = parseJson(body.rentalRates, {});
  return {
    name: body.name,
    category: body.category,
    brand: body.brand,
    model: body.model,
    manufacturingYear: body.manufacturingYear ? Number(body.manufacturingYear) : undefined,
    description: body.description,
    location,
    rentalRates: { hourly: rentalRates.hourly ? Number(rentalRates.hourly) : undefined, daily: rentalRates.daily ? Number(rentalRates.daily) : undefined, monthly: rentalRates.monthly ? Number(rentalRates.monthly) : undefined },
    listingType: body.listingType || 'rental',
    salePrice: body.salePrice ? Number(body.salePrice) : undefined,
    saleStatus: body.saleStatus || 'available',
    securityDeposit: body.securityDeposit ? Number(body.securityDeposit) : 0,
    condition: body.condition,
    availability: body.availability !== 'false'
  };
}

function publicEquipment(equipment) {
  return { ...equipment.toObject ? equipment.toObject() : equipment, owner: equipment.owner?.fullName ? { id: equipment.owner._id, fullName: equipment.owner.fullName } : equipment.owner };
}

export async function listEquipment(request, response) {
  const { search, category, district, state, condition, minDaily, maxDaily, sort = 'newest', page = 1, limit = 12 } = request.query;
  const query = { status: 'active', availability: true, $and: [{ $or: [{ approvalStatus: 'approved' }, { approvalStatus: { $exists: false } }] }], listingType: { $in: ['rental', 'both'] } };
  if (category) query.category = category;
  if (district) query['location.district'] = new RegExp(`^${district.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  if (state) query['location.state'] = new RegExp(`^${state.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  if (condition) query.condition = condition;
  if (search?.trim()) {
    const searchPattern = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ name: searchPattern }, { brand: searchPattern }, { model: searchPattern }, { description: searchPattern }];
  }
  const dailyPrice = {};
  if (minDaily !== undefined && Number.isFinite(Number(minDaily))) dailyPrice.$gte = Math.max(Number(minDaily), 0);
  if (maxDaily !== undefined && Number.isFinite(Number(maxDaily))) dailyPrice.$lte = Math.max(Number(maxDaily), 0);
  if (Object.keys(dailyPrice).length) query['rentalRates.daily'] = dailyPrice;
  const pageNumber = Math.max(Number.isFinite(Number(page)) ? Number(page) : 1, 1);
  const pageSize = Math.min(Math.max(Number.isFinite(Number(limit)) ? Number(limit) : 12, 1), 50);
  const sortMap = { newest: { createdAt: -1 }, oldest: { createdAt: 1 }, price_asc: { 'rentalRates.daily': 1 }, price_desc: { 'rentalRates.daily': -1 } };
  const sortOrder = sortMap[sort] || sortMap.newest;
  const [items, total] = await Promise.all([
    Equipment.find(query).populate('owner', 'fullName').sort(sortOrder).skip((pageNumber - 1) * pageSize).limit(pageSize).lean(),
    Equipment.countDocuments(query)
  ]);
  response.json({ status: 'ok', items: items.map(publicEquipment), filters: { search: search || '', category: category || '', district: district || '', state: state || '', condition: condition || '', minDaily: minDaily || '', maxDaily: maxDaily || '', sort }, pagination: { page: pageNumber, limit: pageSize, total, pages: Math.ceil(total / pageSize) } });
}

export async function getEquipment(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) throw new AppError('Invalid equipment ID.', 400);
  const equipment = await Equipment.findOne({ _id: request.params.id, status: 'active', $or: [{ approvalStatus: 'approved' }, { approvalStatus: { $exists: false } }] }).populate('owner', 'fullName');
  if (!equipment) throw new AppError('Equipment listing not found.', 404);
  response.json({ status: 'ok', equipment: publicEquipment(equipment) });
}

export async function listMyEquipment(request, response) {
  const items = await Equipment.find({ owner: request.user._id, status: { $ne: 'archived' } }).sort({ createdAt: -1 }).lean();
  response.json({ status: 'ok', items: items.map(publicEquipment) });
}

export async function createEquipment(request, response) {
  try {
    const payload = equipmentPayload(request.body);
    const equipment = await Equipment.create({ ...payload, owner: request.user._id, images: (request.files || []).map((file) => uploadPath(file.filename)) });
    response.status(201).json({ status: 'ok', equipment: publicEquipment(equipment) });
  } catch (error) {
    removeUploadedFiles(request.files);
    throw error;
  }
}

export async function updateEquipment(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) { removeUploadedFiles(request.files); throw new AppError('Invalid equipment ID.', 400); }
  const equipment = await Equipment.findOne({ _id: request.params.id, owner: request.user._id, status: { $ne: 'archived' } });
  if (!equipment) { removeUploadedFiles(request.files); throw new AppError('Equipment listing not found.', 404); }
  try {
    Object.assign(equipment, equipmentPayload(request.body));
    if (request.files?.length) {
      removeUploadedUrls(equipment.images);
      equipment.images = request.files.map((file) => uploadPath(file.filename));
    }
    await equipment.save();
    response.json({ status: 'ok', equipment: publicEquipment(equipment) });
  } catch (error) {
    removeUploadedFiles(request.files);
    throw error;
  }
}

export async function deleteEquipment(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) throw new AppError('Invalid equipment ID.', 400);
  const equipment = await Equipment.findOneAndDelete({ _id: request.params.id, owner: request.user._id });
  if (!equipment) throw new AppError('Equipment listing not found.', 404);
  removeUploadedUrls(equipment.images);
  response.json({ status: 'ok', message: 'Equipment listing deleted.' });
}
