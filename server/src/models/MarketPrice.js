import mongoose from 'mongoose';
const marketPriceSchema = new mongoose.Schema({
  crop: { type: String, required: true, trim: true, maxlength: 120, index: true },
  marketName: { type: String, required: true, trim: true, maxlength: 120 },
  state: { type: String, required: true, trim: true, maxlength: 80, index: true },
  district: { type: String, required: true, trim: true, maxlength: 80, index: true },
  minPrice: { type: Number, required: true, min: 0 }, maxPrice: { type: Number, required: true, min: 0 }, modalPrice: { type: Number, required: true, min: 0 },
  unit: { type: String, enum: ['kg', 'quintal', 'ton'], default: 'quintal' }, priceDate: { type: Date, required: true, index: true },
  source: { type: String, trim: true, maxlength: 300 }, lastSyncedAt: Date,
  demoSeedKey: { type: String, select: false, unique: true, sparse: true }
}, { timestamps: true });
marketPriceSchema.index({ crop: 1, state: 1, district: 1, priceDate: -1 });
export default mongoose.model('MarketPrice', marketPriceSchema);
