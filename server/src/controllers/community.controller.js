import mongoose from 'mongoose';
import { config } from '../config/env.js';
import { getRealtimeServer } from '../realtime/io.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import WorkPost from '../models/WorkPost.js';
import MarketPrice from '../models/MarketPrice.js';
import Notification from '../models/Notification.js';
import { Labour, HiringRequest, GovernmentScheme, Event, EventRegistration } from '../models/Community.js';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { createNotification, createNotifications } from '../services/notification.service.js';

const weatherCache = new Map();
const chatHistory = mongoose.models.ChatHistory || mongoose.model('ChatHistory', new mongoose.Schema({ user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true }, question: { type: String, required: true, maxlength: 2000 }, reply: { type: String, required: true, maxlength: 4000 } }, { timestamps: true }));

const idOk = (id) => mongoose.isValidObjectId(id);
const member = (conversation, userId) => conversation.participants.some((id) => id.equals(userId));
export async function listConversations(req, res) {
  const conversations = await Conversation.find({ participants: req.user._id }).populate('participants', 'fullName role').sort({ lastMessageAt: -1 }).lean();
  res.json({ status: 'ok', conversations });
}
export async function createConversation(req, res) {
  if (!idOk(req.body.participantId) || req.body.participantId === String(req.user._id)) throw new AppError('A valid other participant is required.', 400);
  const other = await User.findOne({ _id: req.body.participantId, isActive: true });
  if (!other) throw new AppError('Participant not found.', 404);
  const conversation = await Conversation.create({ participants: [req.user._id, other._id], subject: req.body.subject, contextType: req.body.contextType || 'general', contextId: req.body.contextId });
  res.status(201).json({ status: 'ok', conversation });
}
export async function listMessages(req, res) {
  const conversation = await Conversation.findById(req.params.id);
  if (!conversation || !member(conversation, req.user._id)) throw new AppError('Conversation not found.', 404);
  const messages = await Message.find({ conversation: conversation._id }).populate('sender', 'fullName').sort({ createdAt: 1 }).limit(200).lean();
  await Message.updateMany({ conversation: conversation._id, sender: { $ne: req.user._id }, readBy: { $ne: req.user._id } }, { $addToSet: { readBy: req.user._id } });
  res.json({ status: 'ok', messages });
}
export async function sendMessage(req, res) {
  const conversation = await Conversation.findById(req.params.id);
  if (!conversation || !member(conversation, req.user._id)) throw new AppError('Conversation not found.', 404);
  const since = new Date(Date.now() - 60_000);
  if (await Message.countDocuments({ conversation: conversation._id, sender: req.user._id, createdAt: { $gte: since } }) >= 30) throw new AppError('Message rate limit exceeded.', 429);
  const message = await Message.create({ conversation: conversation._id, sender: req.user._id, body: req.body.body, readBy: [req.user._id] });
  conversation.lastMessageAt = message.createdAt; await conversation.save();
  await message.populate('sender', 'fullName');
  getRealtimeServer()?.to(`conversation:${conversation._id}`).emit('message:receive', message.toObject());
  const recipient = conversation.participants.find((id) => !id.equals(req.user._id));
  await createNotification({ user: recipient, type: 'new_message', message: `${req.user.fullName} sent you a message.`, resourceType: 'conversation', resourceId: conversation._id });
  res.status(201).json({ status: 'ok', message });
}
export async function notifications(req, res) { res.json({ status: 'ok', notifications: await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100).lean() }); }
export async function markNotification(req, res) {
  const item = await Notification.findOneAndUpdate({ _id: req.params.id, user: req.user._id }, { readAt: new Date() }, { new: true });
  if (!item) throw new AppError('Notification not found.', 404); res.json({ status: 'ok', notification: item });
}
export async function markAllNotifications(req, res) {
  const result = await Notification.updateMany({ user: req.user._id, readAt: { $exists: false } }, { $set: { readAt: new Date() } });
  res.json({ status: 'ok', updated: result.modifiedCount });
}

const workPostAudience = {
  update: ['farmer', 'equipment_owner', 'labour_worker'],
  worker_request: ['labour_worker'],
  equipment_request: ['equipment_owner']
};
const workPostLabels = { update: 'work update', worker_request: 'worker request', equipment_request: 'equipment request' };

export async function listWorkPosts(_req, res) {
  const workPosts = await WorkPost.find().populate('author', 'fullName role').sort({ createdAt: -1 }).limit(50).lean();
  res.json({ status: 'ok', workPosts });
}

export async function createWorkPost(req, res) {
  const post = await WorkPost.create({
    kind: req.body.kind,
    title: req.body.title,
    details: req.body.details,
    location: req.body.location,
    neededBy: req.body.neededBy || undefined,
    author: req.user._id,
    authorRole: req.user.role
  });
  const recipients = await User.find({ role: { $in: workPostAudience[post.kind] }, isActive: true, _id: { $ne: req.user._id } }).select('_id').lean();
  if (recipients.length) {
    await createNotifications(recipients.map(({ _id }) => ({
      user: _id,
      type: post.kind,
      message: `${req.user.fullName} posted a ${workPostLabels[post.kind]}: ${post.title}`,
      resourceType: 'work_post',
      resourceId: post._id
    })));
  }
  await post.populate('author', 'fullName role');
  res.status(201).json({ status: 'ok', workPost: post });
}

export async function closeWorkPost(req, res) {
  if (!idOk(req.params.id)) throw new AppError('Invalid work post ID.', 400);
  const filter = req.user.role === 'admin' ? { _id: req.params.id } : { _id: req.params.id, author: req.user._id };
  const post = await WorkPost.findOneAndUpdate(filter, { status: 'closed' }, { new: true });
  if (!post) throw new AppError('Work post not found.', 404);
  res.json({ status: 'ok', workPost: post });
}

export async function listPrices(req, res) {
  const query = {};
  if (req.query.crop) query.crop = new RegExp(req.query.crop.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  if (req.query.state) query.state = new RegExp(`^${req.query.state.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  if (req.query.district) query.district = new RegExp(`^${req.query.district.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  const items = await MarketPrice.find(query).sort({ priceDate: -1 }).limit(100).lean();
  res.json({ status: 'ok', items: items.map((item) => ({ ...item, stale: Date.now() - new Date(item.priceDate).getTime() > 7 * 86400000 })) });
}
export async function priceByCrop(req, res) { req.query.crop = req.params.crop; return listPrices(req, res); }
export async function importPrice(req, res) {
  const item = await MarketPrice.create({ ...req.body, lastSyncedAt: new Date() }); res.status(201).json({ status: 'ok', item });
}

export async function weather(req, res) {
  const location = String(req.query.location || '').trim();
  const hasLatitude = req.query.latitude !== undefined;
  const hasLongitude = req.query.longitude !== undefined;
  if (hasLatitude !== hasLongitude) throw new AppError('Latitude and longitude must be provided together.', 400);
  const latitude = hasLatitude ? Number(req.query.latitude) : undefined;
  const longitude = hasLongitude ? Number(req.query.longitude) : undefined;
  if (hasLatitude && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90 || !Number.isFinite(longitude) || longitude < -180 || longitude > 180)) throw new AppError('Coordinates are outside valid latitude or longitude ranges.', 400);
  if (!hasLatitude && (!location || location.length > 100)) throw new AppError('Provide a valid location or coordinate pair.', 400);
  const forecast = req.path.endsWith('/forecast');
  const cacheKey = hasLatitude
    ? `${forecast ? 'forecast' : 'current'}:${latitude.toFixed(2)},${longitude.toFixed(2)}`
    : `${forecast ? 'forecast' : 'current'}:${location.toLowerCase()}`;
  const cached = weatherCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return res.json({ status: 'ok', ...cached.data, cached: true });
  let place;
  if (hasLatitude) place = { latitude, longitude, name: 'Selected location' };
  else {
    const locationUrl = new URL('https://geocoding-api.open-meteo.com/v1/search'); locationUrl.search = new URLSearchParams({ name: location, count: '1', language: 'en', format: 'json' });
    const geoResponse = await fetch(locationUrl, { signal: AbortSignal.timeout(8000) });
    if (!geoResponse.ok) throw new AppError('Weather service is temporarily unavailable.', 502);
    place = (await geoResponse.json()).results?.[0];
    if (!place) throw new AppError('Location was not found.', 404);
  }
  const weatherUrl = new URL('https://api.open-meteo.com/v1/forecast');
  weatherUrl.search = new URLSearchParams({ latitude: String(place.latitude), longitude: String(place.longitude), current: 'temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code', daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max', forecast_days: '7', timezone: 'auto' });
  const weatherResponse = await fetch(weatherUrl, { signal: AbortSignal.timeout(8000) });
  if (!weatherResponse.ok) throw new AppError('Weather service is temporarily unavailable.', 502);
  const raw = await weatherResponse.json();
  const data = { location: { name: place.name, district: place.admin2, state: place.admin1, country: place.country, latitude: place.latitude, longitude: place.longitude }, current: raw.current, forecast: forecast ? raw.daily : undefined, source: 'Open-Meteo', retrievedAt: new Date().toISOString() };
  weatherCache.set(cacheKey, { data, expiresAt: Date.now() + 10 * 60_000 });
  res.json({ status: 'ok', ...data, cached: false });
}

export async function chatbot(req, res) {
  const question = String(req.body.message || '').trim();
  if (question.length < 1 || question.length > 2000) throw new AppError('Message must be 1 to 2000 characters.', 400);
  const context = ['crop', 'location', 'soilType', 'weather', 'season'].filter((key) => typeof req.body[key] === 'string' && req.body[key].trim().length <= 200).map((key) => `${key}: ${req.body[key].trim()}`).join('\n');
  if (await chatHistory.countDocuments({ user: req.user._id, createdAt: { $gte: new Date(Date.now() - 60_000) } }) >= 10) throw new AppError('Chatbot rate limit exceeded.', 429);
  let reply = 'Farming guidance is temporarily unavailable. Please consult your local agricultural extension office for advice specific to your crop and location.';
  if (config.ai.apiKey) {
    try {
      const providerResponse = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST', signal: AbortSignal.timeout(15000),
        headers: { Authorization: `Bearer ${config.ai.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: config.ai.model, max_tokens: 500, messages: [
          { role: 'system', content: 'You are a cautious agricultural information assistant. Give general, practical farming information. Ask for missing location or crop context when needed. Do not provide a precise pesticide dose or diagnose an urgent crop disease; advise consulting a local agricultural extension officer for chemical, disease, or high-risk decisions. Do not claim live weather or market data unless included in the user message.' },
          { role: 'user', content: `${context ? `Farm context (user supplied):\n${context}\n\n` : ''}${question}` }
        ] })
      });
      if (!providerResponse.ok) throw new Error(`AI provider returned ${providerResponse.status}`);
      const result = await providerResponse.json();
      reply = result.choices?.[0]?.message?.content?.trim() || reply;
    } catch (error) {
      console.error(`Chatbot provider failure: ${error.message}`);
    }
  }
  await chatHistory.create({ user: req.user._id, question, reply });
  res.json({ status: 'ok', reply, disclaimer: 'Verify crop protection and chemical advice with a qualified local expert.' });
}
export async function chatbotHistory(req, res) { res.json({ status: 'ok', history: await chatHistory.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100).lean() }); }
export async function clearChatbotHistory(req, res) { await chatHistory.deleteMany({ user: req.user._id }); res.json({ status: 'ok', deleted: true }); }

export async function listLabour(req, res) {
  const query = { available: true, verified: true };
  if (req.query.skill) query.skills = new RegExp(req.query.skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  if (req.query.district) query['location.district'] = new RegExp(req.query.district.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  if (req.query.maxWage) query.dailyWage = { $lte: Math.max(0, Number(req.query.maxWage)) };
  res.json({ status: 'ok', labour: await Labour.find(query).select('-phone').limit(100).lean() });
}
export async function upsertLabour(req, res) {
  const fields = ['name', 'phone', 'skills', 'experienceYears', 'dailyWage', 'location', 'available', 'profileImage'];
  const values = Object.fromEntries(fields.filter((field) => req.body[field] !== undefined).map((field) => [field, req.body[field]]));
  const worker = await Labour.findOneAndUpdate({ user: req.user._id }, { ...values, user: req.user._id }, { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true });
  res.json({ status: 'ok', labour: worker });
}
export async function getMyLabour(req, res) {
  const worker = await Labour.findOne({ user: req.user._id }).lean();
  if (!worker) return res.json({ status: 'ok', labour: null });
  delete worker.phone;
  res.json({ status: 'ok', labour: worker });
}
export async function getLabour(req, res) {
  if (!idOk(req.params.id)) throw new AppError('Invalid labour profile ID.', 400);
  const worker = await Labour.findOne({ _id: req.params.id, verified: true }).select('-phone').populate('user', 'fullName');
  if (!worker) throw new AppError('Labour profile not found.', 404);
  res.json({ status: 'ok', labour: worker });
}
export async function deleteLabour(req, res) {
  const worker = await Labour.findOneAndUpdate({ user: req.user._id }, { available: false }, { new: true });
  if (!worker) throw new AppError('Labour profile not found.', 404);
  res.json({ status: 'ok', labour: worker });
}
export async function hireLabour(req, res) {
  const labour = await Labour.findOne({ _id: req.params.id, verified: true, available: true }); if (!labour) throw new AppError('Labour profile unavailable.', 404);
  const hiringRequest = await HiringRequest.create({ labour: labour._id, farmer: req.user._id, startDate: req.body.startDate, endDate: req.body.endDate, note: req.body.note });
  await createNotification({ user: labour.user, type: 'hiring_request', message: `${req.user.fullName} sent you a farm work request.`, resourceType: 'hiring_request', resourceId: hiringRequest._id });
  res.status(201).json({ status: 'ok', hiringRequest });
}
export async function myHiring(req, res) {
  const query = req.user.role === 'admin' ? {} : { $or: [{ farmer: req.user._id }, ...(await Labour.find({ user: req.user._id }).distinct('_id')).map((labour) => ({ labour }))] };
  const requests = await HiringRequest.find(query).populate({ path: 'labour', select: 'name skills dailyWage location user' }).populate('farmer', 'fullName').sort({ createdAt: -1 }).lean();
  for (const request of requests) if (request.status === 'accepted' && String(request.farmer?._id) === String(req.user._id)) {
    const worker = await Labour.findById(request.labour._id).select('phone');
    request.labour.phone = worker?.phone;
  }
  res.json({ status: 'ok', requests });
}
export async function updateHiring(req, res) {
  const hiring = await HiringRequest.findById(req.params.id).populate('labour');
  if (!hiring || String(hiring.labour.user) !== String(req.user._id)) throw new AppError('Hiring request not found.', 404);
  if (!['accepted', 'rejected', 'completed'].includes(req.body.status)) throw new AppError('Invalid hiring status.', 400);
  hiring.status = req.body.status; await hiring.save();
  await createNotification({ user: hiring.farmer, type: `hiring_${hiring.status}`, message: `${req.user.fullName} ${hiring.status} your farm work request.`, resourceType: 'hiring_request', resourceId: hiring._id });
  res.json({ status: 'ok', hiringRequest: hiring });
}

export async function listSchemes(req, res) {
  const query = { active: true }; if (req.query.state) query.state = new RegExp(`^${req.query.state.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
  if (req.query.search) query.name = new RegExp(req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  res.json({ status: 'ok', schemes: await GovernmentScheme.find(query).sort({ name: 1 }).limit(100).lean() });
}
export async function createScheme(req, res) { res.status(201).json({ status: 'ok', scheme: await GovernmentScheme.create(req.body) }); }
export async function updateScheme(req, res) { const scheme = await GovernmentScheme.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }); if (!scheme) throw new AppError('Scheme not found.', 404); res.json({ status: 'ok', scheme }); }
export async function listEvents(_req, res) { res.json({ status: 'ok', events: await Event.find({ active: true, startsAt: { $gte: new Date() } }).sort({ startsAt: 1 }).limit(100).lean() }); }
export async function getEvent(req, res) { const event = await Event.findById(req.params.id); if (!event || !event.active) throw new AppError('Event not found.', 404); res.json({ status: 'ok', event }); }
export async function registerEvent(req, res) {
  const event = await Event.findOne({ _id: req.params.id, active: true, startsAt: { $gte: new Date() } }); if (!event) throw new AppError('Event unavailable.', 404);
  if (event.registrationLimit && await EventRegistration.countDocuments({ event: event._id }) >= event.registrationLimit) throw new AppError('Event registration is full.', 409);
  if (await EventRegistration.exists({ event: event._id, user: req.user._id })) throw new AppError('You are already registered for this event.', 409);
  const registration = await EventRegistration.create({ event: event._id, user: req.user._id }); res.status(201).json({ status: 'ok', registration });
}
export async function myRegistrations(req, res) { res.json({ status: 'ok', registrations: await EventRegistration.find({ user: req.user._id }).populate('event').sort({ createdAt: -1 }).lean() }); }
export async function createEvent(req, res) { res.status(201).json({ status: 'ok', event: await Event.create(req.body) }); }
export async function updateEvent(req, res) { const event = await Event.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }); if (!event) throw new AppError('Event not found.', 404); res.json({ status: 'ok', event }); }
