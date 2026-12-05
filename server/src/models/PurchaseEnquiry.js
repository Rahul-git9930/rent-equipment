import mongoose from 'mongoose';

const purchaseEnquirySchema = new mongoose.Schema({
  buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  equipment: { type: mongoose.Schema.Types.ObjectId, ref: 'Equipment', required: true, index: true },
  message: { type: String, required: true, trim: true, minlength: 5, maxlength: 1000 },
  status: { type: String, enum: ['pending', 'contacted', 'closed'], default: 'pending', index: true },
  sellerReply: { type: String, trim: true, maxlength: 1000 }
}, { timestamps: true });

purchaseEnquirySchema.index({ buyer: 1, createdAt: -1 });
purchaseEnquirySchema.index({ seller: 1, createdAt: -1 });

export default mongoose.model('PurchaseEnquiry', purchaseEnquirySchema);
