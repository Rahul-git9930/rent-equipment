import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import Equipment from '../models/Equipment.js';
import { AppError } from '../utils/AppError.js';
import { activeStatuses, parseDate } from '../validators/booking.validators.js';
import { createNotification } from '../services/notification.service.js';

const bookingPopulate = [
  { path: 'equipment', select: 'name category location rentalRates securityDeposit images' },
  { path: 'farmer', select: 'fullName email phone' },
  { path: 'owner', select: 'fullName email phone' }
];

function publicBooking(booking) {
  return booking.toObject ? booking.toObject() : booking;
}

function overlapQuery(equipmentId, startDate, endDate, excludedId) {
  const query = { equipment: equipmentId, status: { $in: activeStatuses }, startDate: { $lt: endDate }, endDate: { $gt: startDate } };
  if (excludedId) query._id = { $ne: excludedId };
  return query;
}

async function assertNoOverlap(equipmentId, startDate, endDate, session, excludedId) {
  const query = Booking.findOne(overlapQuery(equipmentId, startDate, endDate, excludedId));
  if (session) query.session(session);
  const conflict = await query;
  if (conflict) throw new AppError('Equipment is already requested for part of these dates.', 409);
}

export async function createBooking(request, response) {
  if (!mongoose.isValidObjectId(request.body.equipmentId)) throw new AppError('Invalid equipment ID.', 400);
  const startDate = parseDate(request.body.startDate);
  const endDate = parseDate(request.body.endDate);
  const equipment = await Equipment.findOne({ _id: request.body.equipmentId, status: 'active', availability: true });
  if (!equipment) throw new AppError('Equipment is not available for booking.', 404);
  if (!equipment.rentalRates?.daily || equipment.listingType === 'sale') throw new AppError('This listing is not available for rental.', 400);
  if (equipment.owner.equals(request.user._id)) throw new AppError('You cannot book your own equipment.', 400);
  const durationDays = Math.ceil((endDate - startDate) / 86400000);
  const rentalAmount = durationDays * equipment.rentalRates.daily;
  const securityDeposit = equipment.securityDeposit || 0;
  const session = await mongoose.startSession();
  try {
    let booking;
    await session.withTransaction(async () => {
      await assertNoOverlap(equipment._id, startDate, endDate, session);
      [booking] = await Booking.create([{
        farmer: request.user._id,
        owner: equipment.owner,
        equipment: equipment._id,
        startDate,
        endDate,
        durationDays,
        rentalRateDaily: equipment.rentalRates.daily,
        rentalAmount,
        securityDeposit,
        totalAmount: rentalAmount + securityDeposit,
        notes: request.body.notes
      }], { session });
    });
    await createNotification({ user: equipment.owner, type: 'booking_request', message: `${request.user.fullName} requested to book ${equipment.name}.`, resourceType: 'booking', resourceId: booking._id });
    await booking.populate(bookingPopulate);
    response.status(201).json({ status: 'ok', booking: publicBooking(booking) });
  } finally {
    await session.endSession();
  }
}

export async function listFarmerBookings(request, response) {
  const bookings = await Booking.find({ farmer: request.user._id }).populate(bookingPopulate).sort({ createdAt: -1 }).lean();
  response.json({ status: 'ok', bookings });
}

export async function listOwnerBookings(request, response) {
  const bookings = await Booking.find({ owner: request.user._id }).populate(bookingPopulate).sort({ createdAt: -1 }).lean();
  response.json({ status: 'ok', bookings });
}

export async function getBooking(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) throw new AppError('Invalid booking ID.', 400);
  const booking = await Booking.findOne({ _id: request.params.id, $or: [{ farmer: request.user._id }, { owner: request.user._id }] }).populate(bookingPopulate);
  if (!booking) throw new AppError('Booking not found.', 404);
  response.json({ status: 'ok', booking: publicBooking(booking) });
}

export async function updateBookingStatus(request, response) {
  if (!mongoose.isValidObjectId(request.params.id)) throw new AppError('Invalid booking ID.', 400);
  const booking = await Booking.findById(request.params.id).populate('equipment', 'name');
  if (!booking) throw new AppError('Booking not found.', 404);
  const nextStatus = request.body.status;
  const ownerTransitions = { pending: ['accepted', 'rejected'], accepted: ['confirmed', 'ongoing'], confirmed: ['ongoing'], ongoing: ['completed'] };
  const farmerTransitions = { pending: ['cancelled'], accepted: ['cancelled'], confirmed: ['cancelled'] };
  const isOwner = booking.owner.equals(request.user._id);
  const isFarmer = booking.farmer.equals(request.user._id);
  if (!isOwner && !isFarmer) throw new AppError('You do not have access to this booking.', 403);
  const transitions = isOwner ? ownerTransitions : farmerTransitions;
  if (!transitions[booking.status]?.includes(nextStatus)) throw new AppError(`Cannot change booking from ${booking.status} to ${nextStatus}.`, 400);
  if (isOwner && ['accepted', 'confirmed', 'ongoing'].includes(nextStatus)) {
    await assertNoOverlap(booking.equipment._id, booking.startDate, booking.endDate, null, booking._id);
  }
  booking.status = nextStatus;
  if (nextStatus === 'cancelled') booking.cancellationReason = request.body.cancellationReason;
  if (nextStatus === 'ongoing') booking.handoverAt = new Date();
  if (nextStatus === 'completed') booking.returnedAt = new Date();
  await booking.save();
  const recipient = booking.farmer.equals(request.user._id) ? booking.owner : booking.farmer;
  await createNotification({ user: recipient, type: `booking_${nextStatus}`, message: `${request.user.fullName} updated your ${booking.equipment.name} booking to ${nextStatus}.`, resourceType: 'booking', resourceId: booking._id });
  await booking.populate(bookingPopulate);
  response.json({ status: 'ok', booking: publicBooking(booking) });
}
