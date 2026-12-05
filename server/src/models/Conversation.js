import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema({
  participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }],
  subject: { type: String, trim: true, maxlength: 160 },
  contextType: { type: String, enum: ['booking', 'product', 'general'], default: 'general' },
  contextId: { type: mongoose.Schema.Types.ObjectId },
  lastMessageAt: { type: Date, default: Date.now }
}, { timestamps: true });
conversationSchema.index({ participants: 1, lastMessageAt: -1 });
export default mongoose.model('Conversation', conversationSchema);
