import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import Payment from '../models/Payment.js';
import { AppError } from '../utils/AppError.js';
import { createGatewayOrder, verifyPaymentSignature, verifyWebhookSignature } from '../services/payment.service.js';
import { createNotification } from '../services/notification.service.js';

export async function createPaymentOrder(request, response) {
  if (!mongoose.isValidObjectId(request.params.bookingId)) throw new AppError('Invalid booking ID.', 400);
  const booking = await Booking.findOne({ _id: request.params.bookingId, farmer: request.user._id }).populate('equipment', 'name');
  if (!booking) throw new AppError('Booking not found.', 404);
  if (!['accepted', 'confirmed'].includes(booking.status)) throw new AppError('Payment is available only for accepted or confirmed bookings.', 400);
  const existing = await Payment.findOne({ booking: booking._id });
  if (existing?.status === 'paid') return response.json({ status: 'ok', payment: existing });
  if (existing?.providerOrderId) return response.json({ status: 'ok', payment: existing, keyId: process.env.RAZORPAY_KEY_ID });

  const order = await createGatewayOrder({ amount: booking.totalAmount, receipt: `booking_${booking._id}`, notes: { bookingId: booking._id.toString(), equipment: booking.equipment.name } });
  const payment = await Payment.findOneAndUpdate(
    { booking: booking._id },
    { booking: booking._id, farmer: booking.farmer, owner: booking.owner, amount: booking.totalAmount, providerOrderId: order.id, status: 'created' },
    { upsert: true, new: true, runValidators: true }
  );
  response.status(201).json({ status: 'ok', keyId: process.env.RAZORPAY_KEY_ID, order: { id: order.id, amount: order.amount, currency: order.currency }, payment });
}

export async function getBookingPayment(request, response) {
  if (!mongoose.isValidObjectId(request.params.bookingId)) throw new AppError('Invalid booking ID.', 400);
  const payment = await Payment.findOne({ booking: request.params.bookingId, $or: [{ farmer: request.user._id }, { owner: request.user._id }] });
  response.json({ status: 'ok', payment: payment || null });
}

export async function verifyPayment(request, response) {
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = request.body;
  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) throw new AppError('Payment verification details are required.', 400);
  const payment = await Payment.findOne({ providerOrderId: razorpayOrderId, farmer: request.user._id });
  if (!payment) throw new AppError('Payment order not found.', 404);
  let valid = false;
  try { valid = verifyPaymentSignature({ orderId: razorpayOrderId, paymentId: razorpayPaymentId, signature: razorpaySignature }); } catch { valid = false; }
  if (!valid) throw new AppError('Payment signature verification failed.', 400);
  const alreadyPaid = payment.status === 'paid';
  payment.providerPaymentId = razorpayPaymentId;
  payment.status = 'paid';
  payment.paidAt = new Date();
  await payment.save();
  await Booking.updateOne({ _id: payment.booking, status: 'accepted' }, { $set: { status: 'confirmed' } });
  if (!alreadyPaid) await createNotification({ user: payment.owner, type: 'payment_confirmed', message: `${request.user.fullName} completed a booking payment.`, resourceType: 'payment', resourceId: payment._id });
  response.json({ status: 'ok', payment });
}

export async function handleWebhook(request, response) {
  const signature = request.get('x-razorpay-signature');
  if (!signature || !configWebhookConfigured()) return response.status(400).json({ status: 'error', message: 'Webhook signature is missing.' });
  let valid = false;
  try { valid = verifyWebhookSignature(request.body, signature); } catch { valid = false; }
  if (!valid) return response.status(400).json({ status: 'error', message: 'Webhook signature verification failed.' });
  const event = JSON.parse(request.body.toString('utf8'));
  const paymentEntity = event.payload?.payment?.entity;
  const orderId = paymentEntity?.order_id;
  if (orderId && ['payment.captured', 'order.paid'].includes(event.event)) {
    const payment = await Payment.findOneAndUpdate({ providerOrderId: orderId, status: { $ne: 'paid' } }, { providerPaymentId: paymentEntity.id, status: 'paid', paidAt: new Date() }, { new: true });
    if (payment) {
      await Booking.updateOne({ _id: payment.booking, status: 'accepted' }, { $set: { status: 'confirmed' } });
      await createNotification({ user: payment.owner, type: 'payment_confirmed', message: 'A booking payment has been confirmed.', resourceType: 'payment', resourceId: payment._id });
    }
  }
  if (orderId && event.event === 'payment.failed') {
    const payment = await Payment.findOneAndUpdate(
      { providerOrderId: orderId, status: { $nin: ['paid', 'failed'] } },
      { status: 'failed', failureReason: paymentEntity?.error_description || 'Payment failed.' },
      { new: true }
    );
    if (payment) await createNotification({ user: payment.farmer, type: 'payment_failed', message: 'Your booking payment could not be completed. Please retry from your bookings.', resourceType: 'payment', resourceId: payment._id });
  }
  response.json({ status: 'ok' });
}

function configWebhookConfigured() {
  return Boolean(process.env.RAZORPAY_WEBHOOK_SECRET);
}
