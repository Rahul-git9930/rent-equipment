import mongoose from 'mongoose';

const workPostSchema = new mongoose.Schema({
  demoSeedKey: { type: String, select: false, unique: true, sparse: true },
  kind: { type: String, enum: ['update', 'worker_request', 'equipment_request'], required: true },
  title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
  details: { type: String, required: true, trim: true, minlength: 10, maxlength: 1500 },
  location: { type: String, trim: true, maxlength: 160 },
  neededBy: Date,
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  authorRole: { type: String, enum: ['farmer', 'equipment_owner', 'labour_worker', 'admin'], required: true },
  status: { type: String, enum: ['open', 'closed'], default: 'open', index: true }
}, { timestamps: true });

workPostSchema.index({ status: 1, createdAt: -1 });
export default mongoose.model('WorkPost', workPostSchema);
