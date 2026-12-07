import { Server } from 'socket.io';
import User from '../models/User.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import { verifyAccessToken } from '../utils/authTokens.js';
import { setRealtimeServer } from './io.js';
import { createNotification } from '../services/notification.service.js';

const onlineUsers = new Map();
const roomFor = (id) => `conversation:${id}`;

export function attachRealtime(server, origin) {
  const io = new Server(server, { cors: { origin, methods: ['GET', 'POST'] }, maxHttpBufferSize: 16 * 1024 });
  setRealtimeServer(io);
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Authentication required.'));
      const payload = verifyAccessToken(token);
      const user = await User.findById(payload.sub);
      if (!user?.isActive) return next(new Error('Account unavailable.'));
      socket.user = user;
      next();
    } catch { next(new Error('Invalid or expired authentication token.')); }
  });

  io.on('connection', (socket) => {
    const userId = String(socket.user._id);
    socket.join(`user:${userId}`);
    const prior = onlineUsers.get(userId) || 0;
    onlineUsers.set(userId, prior + 1);
    if (prior === 0) io.emit('user:online', { userId });

    socket.on('conversation:join', async ({ conversationId } = {}, ack = () => {}) => {
      try {
        if (!/^[a-f\d]{24}$/i.test(conversationId || '')) return ack({ error: 'Invalid conversation.' });
        const conversation = await Conversation.findById(conversationId).select('participants');
        if (!conversation?.participants.some((id) => id.equals(socket.user._id))) return ack({ error: 'Conversation not found.' });
        socket.join(roomFor(conversationId)); ack({ ok: true });
      } catch { ack({ error: 'Unable to join conversation.' }); }
    });

    socket.on('message:send', async ({ conversationId, body } = {}, ack = () => {}) => {
      try {
        if (!/^[a-f\d]{24}$/i.test(conversationId || '') || typeof body !== 'string' || !body.trim() || body.trim().length > 4000) return ack({ error: 'Invalid message.' });
        const since = new Date(Date.now() - 60_000);
        if (await Message.countDocuments({ sender: socket.user._id, createdAt: { $gte: since } }) >= 30) return ack({ error: 'Message rate limit exceeded.' });
        const conversation = await Conversation.findById(conversationId);
        if (!conversation?.participants.some((id) => id.equals(socket.user._id))) return ack({ error: 'Conversation not found.' });
        const message = await Message.create({ conversation: conversation._id, sender: socket.user._id, body: body.trim(), readBy: [socket.user._id] });
        conversation.lastMessageAt = message.createdAt; await conversation.save();
        const payload = { ...message.toObject(), sender: { _id: socket.user._id, fullName: socket.user.fullName } };
        io.to(roomFor(conversationId)).emit('message:receive', payload);
        const recipient = conversation.participants.find((id) => !id.equals(socket.user._id));
        await createNotification({ user: recipient, type: 'new_message', message: `${socket.user.fullName} sent you a message.`, resourceType: 'conversation', resourceId: conversation._id });
        ack({ ok: true, message: payload });
      } catch { ack({ error: 'Unable to send message.' }); }
    });

    socket.on('message:read', async ({ conversationId, messageId } = {}, ack = () => {}) => {
      try {
        const conversation = await Conversation.findById(conversationId).select('participants');
        if (!conversation?.participants.some((id) => id.equals(socket.user._id))) return ack({ error: 'Conversation not found.' });
        const filter = { conversation: conversation._id, sender: { $ne: socket.user._id }, readBy: { $ne: socket.user._id } };
        if (messageId) filter._id = messageId;
        await Message.updateMany(filter, { $addToSet: { readBy: socket.user._id } });
        io.to(roomFor(conversationId)).emit('message:read', { conversationId, messageId, userId }); ack({ ok: true });
      } catch { ack({ error: 'Unable to mark messages read.' }); }
    });

    for (const event of ['typing:start', 'typing:stop']) socket.on(event, async ({ conversationId } = {}) => {
      if (!/^[a-f\d]{24}$/i.test(conversationId || '')) return;
      const conversation = await Conversation.findById(conversationId).select('participants');
      if (conversation?.participants.some((id) => id.equals(socket.user._id))) socket.to(roomFor(conversationId)).emit(event, { conversationId, userId });
    });

    socket.on('disconnect', () => {
      const count = (onlineUsers.get(userId) || 1) - 1;
      if (count <= 0) { onlineUsers.delete(userId); io.emit('user:offline', { userId }); }
      else onlineUsers.set(userId, count);
    });
  });
  return io;
}
