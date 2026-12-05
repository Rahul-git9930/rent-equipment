import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { config } from '../config/env.js';

function gateway() {
  if (!config.razorpay.keyId || !config.razorpay.keySecret) throw new Error('Razorpay credentials are not configured.');
  return new Razorpay({ key_id: config.razorpay.keyId, key_secret: config.razorpay.keySecret });
}

export function createGatewayOrder({ amount, receipt, notes }) {
  return gateway().orders.create({ amount: Math.round(amount * 100), currency: 'INR', receipt, notes });
}

export function verifyPaymentSignature({ orderId, paymentId, signature }) {
  const expected = crypto.createHmac('sha256', config.razorpay.keySecret).update(`${orderId}|${paymentId}`).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}

export function verifyWebhookSignature(rawBody, signature) {
  const expected = crypto.createHmac('sha256', config.razorpay.webhookSecret).update(rawBody).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}
