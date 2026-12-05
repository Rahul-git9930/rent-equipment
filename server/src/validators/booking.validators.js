const activeStatuses = ['pending', 'accepted', 'confirmed', 'ongoing'];

function parseDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function createBookingSchema({ body }) {
  const errors = {};
  const start = parseDate(body.startDate);
  const end = parseDate(body.endDate);
  if (!body.equipmentId) errors.equipmentId = 'Equipment ID is required.';
  if (!start) errors.startDate = 'Start date must use YYYY-MM-DD.';
  if (!end) errors.endDate = 'End date must use YYYY-MM-DD.';
  if (start && end && end <= start) errors.dateRange = 'End date must be after start date.';
  if (body.notes?.length > 500) errors.notes = 'Notes cannot exceed 500 characters.';
  return { valid: Object.keys(errors).length === 0, errors };
}

export function bookingStatusSchema({ body }) {
  const errors = {};
  if (!['accepted', 'rejected', 'confirmed', 'ongoing', 'completed', 'cancelled'].includes(body.status)) errors.status = 'Invalid booking status.';
  if (body.cancellationReason?.length > 300) errors.cancellationReason = 'Cancellation reason cannot exceed 300 characters.';
  return { valid: Object.keys(errors).length === 0, errors };
}

export { activeStatuses, parseDate };
