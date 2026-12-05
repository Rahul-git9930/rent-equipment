const kinds = ['update', 'worker_request', 'equipment_request'];

export function workPostSchema({ body }) {
  const errors = {};
  if (!kinds.includes(body.kind)) errors.kind = 'Choose an update, worker request, or equipment request.';
  if (typeof body.title !== 'string' || body.title.trim().length < 3 || body.title.length > 120) errors.title = 'Title must be 3 to 120 characters.';
  if (typeof body.details !== 'string' || body.details.trim().length < 10 || body.details.length > 1500) errors.details = 'Details must be 10 to 1500 characters.';
  if (body.location !== undefined && (typeof body.location !== 'string' || body.location.length > 160)) errors.location = 'Location cannot exceed 160 characters.';
  if (body.neededBy !== undefined && body.neededBy !== '' && Number.isNaN(Date.parse(body.neededBy))) errors.neededBy = 'Enter a valid needed-by date.';
  return { valid: Object.keys(errors).length === 0, errors };
}
