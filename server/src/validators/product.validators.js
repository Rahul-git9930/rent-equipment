const isText = (value, min, max) => typeof value === 'string' && value.trim().length >= min && value.length <= max;

export function productSchema({ body }) {
  const errors = {};
  if (!isText(body.name, 2, 120)) errors.name = 'Name must be 2 to 120 characters.';
  if (!isText(body.description, 10, 2000)) errors.description = 'Description must be 10 to 2000 characters.';
  if (!body.category) errors.category = 'Category is required.';
  if (!['kg', 'quintal', 'ton'].includes(body.unit)) errors.unit = 'Unit must be kg, quintal, or ton.';
  for (const field of ['quantity', 'pricePerUnit']) if (!Number.isFinite(Number(body[field])) || Number(body[field]) < (field === 'quantity' ? 0.01 : 0)) errors[field] = `${field} must be a valid positive number.`;
  if (!body.location || !isText(body.location.district, 1, 80) || !isText(body.location.state, 1, 80)) errors.location = 'District and state are required.';
  if (body.images !== undefined && (!Array.isArray(body.images) || body.images.length > 10 || body.images.some((image) => typeof image !== 'string' || image.length > 500))) errors.images = 'Provide up to 10 valid image URLs.';
  if (body.localName !== undefined && !isText(body.localName, 1, 120)) errors.localName = 'Local name cannot exceed 120 characters.';
  if (body.organic !== undefined && typeof body.organic !== 'boolean') errors.organic = 'Organic must be a boolean.';
  return { valid: Object.keys(errors).length === 0, errors };
}

export function productUpdateSchema(request) {
  const result = productSchema({ body: { ...request.body, category: request.body.category ?? 'existing', name: request.body.name ?? 'ok', description: request.body.description ?? 'long enough description', unit: request.body.unit ?? 'kg', quantity: request.body.quantity ?? 1, pricePerUnit: request.body.pricePerUnit ?? 0, location: request.body.location ?? { district: 'x', state: 'x' } } });
  if (request.body.category === undefined) delete result.errors.category;
  return { valid: Object.keys(result.errors).length === 0, errors: result.errors };
}

export function orderSchema({ body }) {
  const errors = {};
  if (!Number.isFinite(Number(body.quantity)) || Number(body.quantity) <= 0) errors.quantity = 'Quantity must be a positive number.';
  if (body.note !== undefined && (typeof body.note !== 'string' || body.note.length > 1000)) errors.note = 'Note cannot exceed 1000 characters.';
  return { valid: Object.keys(errors).length === 0, errors };
}

export function orderStatusSchema({ body }) {
  const errors = {};
  if (!['accepted', 'rejected', 'dispatched', 'completed'].includes(body.status)) errors.status = 'Invalid order status.';
  return { valid: Object.keys(errors).length === 0, errors };
}

export function productApprovalSchema({ body }) {
  const errors = {};
  if (!['approved', 'rejected'].includes(body.approvalStatus)) errors.approvalStatus = 'Approval status must be approved or rejected.';
  if (body.rejectionReason !== undefined && (typeof body.rejectionReason !== 'string' || body.rejectionReason.length > 500)) errors.rejectionReason = 'Reason cannot exceed 500 characters.';
  return { valid: Object.keys(errors).length === 0, errors };
}

export function categorySchema({ body }) {
  const errors = {};
  if (!isText(body.name, 2, 80)) errors.name = 'Category name must be 2 to 80 characters.';
  if (body.description !== undefined && (typeof body.description !== 'string' || body.description.length > 500)) errors.description = 'Description cannot exceed 500 characters.';
  return { valid: Object.keys(errors).length === 0, errors };
}
