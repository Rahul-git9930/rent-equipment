const categories = ['tractor', 'harvester', 'tillage', 'planting', 'sprayer', 'water_pump', 'trailer', 'other'];
const conditions = ['new', 'excellent', 'good', 'fair'];
const listingTypes = ['rental', 'sale', 'both'];

function objectField(value) {
  if (typeof value !== 'string') return value || {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function equipmentSchema({ body }) {
  const errors = {};
  const location = objectField(body.location);
  const rentalRates = objectField(body.rentalRates);
  if (!body.name?.trim()) errors.name = 'Equipment name is required.';
  if (!categories.includes(body.category)) errors.category = 'Select a valid equipment category.';
  if (!body.description || body.description.trim().length < 20) errors.description = 'Description must be at least 20 characters.';
  if (!location?.district?.trim()) errors.district = 'District is required.';
  if (!location?.state?.trim()) errors.state = 'State is required.';
  if (!/^[1-9][0-9]{5}$/.test(location?.pinCode || '')) errors.pinCode = 'A valid six-digit PIN code is required.';
  if (!conditions.includes(body.condition)) errors.condition = 'Select a valid equipment condition.';
  if (!listingTypes.includes(body.listingType || 'rental')) errors.listingType = 'Select a valid listing type.';
  if (['sale', 'both'].includes(body.listingType) && (!Number.isFinite(Number(body.salePrice)) || Number(body.salePrice) <= 0)) errors.salePrice = 'A positive sale price is required for sale listings.';
  const dailyRate = Number(rentalRates?.daily);
  if (['rental', 'both'].includes(body.listingType || 'rental') && (!Number.isFinite(dailyRate) || dailyRate < 0)) errors.dailyRate = 'A valid daily rental rate is required.';
  return { valid: Object.keys(errors).length === 0, errors };
}
