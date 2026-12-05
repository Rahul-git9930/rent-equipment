import mongoose from 'mongoose';

const productSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120, index: true },
  localName: { type: String, trim: true, maxlength: 120 },
  category: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductCategory', required: true, index: true },
  description: { type: String, required: true, trim: true, minlength: 10, maxlength: 2000 },
  images: [{ type: String, trim: true, maxlength: 500 }],
  quantity: { type: Number, required: true, min: 0.01 },
  unit: { type: String, required: true, enum: ['kg', 'quintal', 'ton'], index: true },
  pricePerUnit: { type: Number, required: true, min: 0 },
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  demoSeedKey: { type: String, select: false, unique: true, sparse: true },
  location: {
    village: { type: String, trim: true, maxlength: 80 },
    district: { type: String, required: true, trim: true, maxlength: 80 },
    state: { type: String, required: true, trim: true, maxlength: 80 },
    pinCode: { type: String, trim: true, match: /^[1-9][0-9]{5}$/ }
  },
  harvestDate: { type: Date },
  organic: { type: Boolean, default: false },
  availability: { type: Boolean, default: true, index: true },
  approvalStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
  rejectionReason: { type: String, trim: true, maxlength: 500 }
}, { timestamps: true });

productSchema.index({ approvalStatus: 1, availability: 1, category: 1, pricePerUnit: 1 });
productSchema.index({ name: 'text', localName: 'text', description: 'text' });

export default mongoose.model('Product', productSchema);
