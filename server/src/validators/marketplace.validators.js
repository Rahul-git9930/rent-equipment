export function enquirySchema({ body }) {
  const errors = {};
  if (!body.message || body.message.trim().length < 5) errors.message = 'Message must be at least 5 characters.';
  if (body.message?.length > 1000) errors.message = 'Message cannot exceed 1000 characters.';
  return { valid: Object.keys(errors).length === 0, errors };
}

export function enquiryStatusSchema({ body }) {
  const errors = {};
  if (!['contacted', 'closed'].includes(body.status)) errors.status = 'Status must be contacted or closed.';
  if (body.sellerReply?.length > 1000) errors.sellerReply = 'Reply cannot exceed 1000 characters.';
  return { valid: Object.keys(errors).length === 0, errors };
}
