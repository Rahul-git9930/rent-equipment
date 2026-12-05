import nodemailer from 'nodemailer';
import { config } from '../config/env.js';

function createTransporter() {
  if (!config.smtp.host || !config.smtp.user || !config.smtp.password) {
    throw new Error('SMTP configuration is required to send authentication emails.');
  }

  return nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.secure,
    auth: { user: config.smtp.user, pass: config.smtp.password }
  });
}

async function sendMail({ to, subject, text }) {
  const transporter = createTransporter();
  await transporter.sendMail({ from: config.smtp.from, to, subject, text });
}

export function sendVerificationEmail(email, code) {
  return sendMail({
    to: email,
    subject: 'Verify your Krushihub email',
    text: `Your Krushihub verification code is ${code}. It expires in 10 minutes.`
  });
}

export function sendPasswordResetEmail(email, token) {
  const resetUrl = `${config.clientOrigin}/reset-password?token=${token}`;
  return sendMail({
    to: email,
    subject: 'Reset your Krushihub password',
    text: `Use this link to reset your password: ${resetUrl}. It expires in 30 minutes.`
  });
}
