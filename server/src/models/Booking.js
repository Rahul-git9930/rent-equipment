import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema({
  demoSeedKey: { type: String, select: false, unique: true, sparse: true },
  farmer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  equipment: { type: mongoose.Schema.Types.ObjectId, ref: 'Equipment', required: true, index: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  durationDays: { type: Number, required: true, min: 1 },
  rentalRateDaily: { type: Number, required: true, min: 0 },
  rentalAmount: { type: Number, required: true, min: 0 },
  securityDeposit: { type: Number, required: true, min: 0 },
  totalAmount: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ['pending', 'accepted', 'rejected', 'confirmed', 'ongoing', 'completed', 'cancelled'], default: 'pending', index: true },
  notes: { type: String, trim: true, maxlength: 500 },
  cancellationReason: { type: String, trim: true, maxlength: 300 },
  handoverAt: Date,
  returnedAt: Date
}, { timestamps: true });

bookingSchema.index({ equipment: 1, startDate: 1, endDate: 1, status: 1 });
bookingSchema.index({ farmer: 1, createdAt: -1 });
bookingSchema.index({ owner: 1, createdAt: -1 });

export default mongoose.model('Booking', bookingSchema);
