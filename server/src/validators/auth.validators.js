const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^(?:\+91[ -]?)?[6-9][0-9]{9}$/;
const pinCodePattern = /^[1-9][0-9]{5}$/;

export function registrationSchema({ body }) {
  const errors = {};
  const fullName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.replace(/[\s()-]/g, '') : '';
  if (fullName.length < 2 || fullName.length > 100) errors.fullName = 'Name must be between 2 and 100 characters.';
  if (!emailPattern.test(email)) errors.email = 'Enter a valid email address.';
  if (!phonePattern.test(phone)) errors.phone = 'Enter a valid 10-digit Indian mobile number, optionally starting with +91.';
  if (typeof body.password !== 'string' || body.password.length < 8 || body.password.length > 128) errors.password = 'Password must be between 8 and 128 characters.';
  if (body.password !== body.confirmPassword) errors.confirmPassword = 'Passwords do not match.';
  if (!['farmer', 'equipment_owner', 'labour_worker'].includes(body.role)) errors.role = 'Select farmer, equipment owner, or labour worker.';
  const pinCode = typeof body.address?.pinCode === 'string' ? body.address.pinCode.trim() : body.address?.pinCode;
  if (pinCode && !pinCodePattern.test(pinCode)) errors.pinCode = 'PIN code must be six digits.';
  return { valid: Object.keys(errors).length === 0, errors };
}

export function loginSchema({ body }) {
  const errors = {};
  if (!emailPattern.test(typeof body.email === 'string' ? body.email.trim() : '')) errors.email = 'Enter a valid email address.';
  if (!body.password) errors.password = 'Password is required.';
  return { valid: Object.keys(errors).length === 0, errors };
}

export function verifyEmailSchema({ body }) {
  const errors = {};
  if (!body.userId) errors.userId = 'User ID is required.';
  if (!/^\d{6}$/.test(body.code || '')) errors.code = 'Verification code must be six digits.';
  return { valid: Object.keys(errors).length === 0, errors };
}

export function forgotPasswordSchema({ body }) {
  return { valid: emailPattern.test(body.email || ''), errors: { email: 'A valid email is required.' } };
}

export function resetPasswordSchema({ body }) {
  const errors = {};
  if (!body.token) errors.token = 'Reset token is required.';
  if (!body.password || body.password.length < 8) errors.password = 'Password must be at least 8 characters.';
  if (body.password !== body.confirmPassword) errors.confirmPassword = 'Passwords do not match.';
  return { valid: Object.keys(errors).length === 0, errors };
}
