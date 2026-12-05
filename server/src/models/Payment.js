import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema({
  booking: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true, index: true },
  farmer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  provider: { type: String, enum: ['razorpay'], default: 'razorpay' },
  providerOrderId: { type: String, unique: true, sparse: true, index: true },
  providerPaymentId: { type: String, unique: true, sparse: true },
  amount: { type: Number, required: true, min: 0 },
  currency: { type: String, default: 'INR', enum: ['INR'] },
  status: { type: String, enum: ['created', 'paid', 'failed', 'refunded'], default: 'created', index: true },
  failureReason: { type: String, maxlength: 500 },
  paidAt: Date,
  refundedAt: Date
}, { timestamps: true });

export default mongoose.model('Payment', paymentSchema);
