import Notification from '../models/Notification.js';
import { getRealtimeServer } from '../realtime/io.js';

const userRoom = (userId) => `user:${userId}`;

function emitNotification(notification) {
  getRealtimeServer()?.to(userRoom(notification.user)).emit('notification:new', notification);
}

export async function createNotification(data) {
  const notification = await Notification.create(data);
  const payload = notification.toObject();
  emitNotification(payload);
  return notification;
}

export async function createNotifications(items) {
  if (!items.length) return [];
  const notifications = await Notification.insertMany(items);
  for (const notification of notifications) emitNotification(notification.toObject());
  return notifications;
}
