import mongoose from 'mongoose';

const locationSchema = new mongoose.Schema({
  village: { type: String, trim: true, maxlength: 80 },
  district: { type: String, required: true, trim: true, maxlength: 80 },
  state: { type: String, required: true, trim: true, maxlength: 80 },
  pinCode: { type: String, trim: true, match: /^[1-9][0-9]{5}$/ }
}, { _id: false });

const equipmentSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  demoSeedKey: { type: String, select: false, unique: true, sparse: true },
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
  category: { type: String, required: true, enum: ['tractor', 'harvester', 'tillage', 'planting', 'sprayer', 'water_pump', 'trailer', 'other'], index: true },
  brand: { type: String, trim: true, maxlength: 80 },
  model: { type: String, trim: true, maxlength: 80 },
  manufacturingYear: { type: Number, min: 1950, max: new Date().getFullYear() },
  description: { type: String, required: true, trim: true, minlength: 20, maxlength: 2000 },
  location: { type: locationSchema, required: true },
  rentalRates: {
    hourly: { type: Number, min: 0 },
    daily: { type: Number, min: 0 },
    monthly: { type: Number, min: 0 }
  },
  listingType: { type: String, enum: ['rental', 'sale', 'both'], default: 'rental', index: true },
  salePrice: { type: Number, min: 0 },
  saleStatus: { type: String, enum: ['available', 'sold'], default: 'available', index: true },
  securityDeposit: { type: Number, default: 0, min: 0 },
  condition: { type: String, required: true, enum: ['new', 'excellent', 'good', 'fair'] },
  images: [{ type: String, trim: true }],
  availability: { type: Boolean, default: true },
  approvalStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
  status: { type: String, enum: ['active', 'archived'], default: 'active', index: true }
}, { timestamps: true });

equipmentSchema.index({ status: 1, category: 1, 'location.district': 1 });
equipmentSchema.index({ status: 1, listingType: 1, saleStatus: 1 });

export default mongoose.model('Equipment', equipmentSchema);
