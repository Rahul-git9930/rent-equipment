import User from '../models/User.js';

function profileCompletion(user) {
  const fields = [user.fullName, user.email, user.phone, user.address?.village, user.address?.district, user.address?.state, user.address?.pinCode];
  return Math.round((fields.filter(Boolean).length / fields.length) * 100);
}

function accountSummary(user) {
  return {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    isActive: user.isActive,
    profileCompletion: profileCompletion(user),
    joinedAt: user.createdAt
  };
}

export async function getDashboardOverview(request, response) {
  const user = request.user;
  const overview = { account: accountSummary(user) };

  if (user.role === 'admin') {
    const [totalUsers, farmers, equipmentOwners, admins, verifiedUsers, activeUsers, recentUsers] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'farmer' }),
      User.countDocuments({ role: 'equipment_owner' }),
      User.countDocuments({ role: 'admin' }),
      User.countDocuments({ isEmailVerified: true }),
      User.countDocuments({ isActive: true }),
      User.find({}, 'fullName email role isEmailVerified isActive createdAt').sort({ createdAt: -1 }).limit(8).lean()
    ]);
    overview.admin = { metrics: { totalUsers, farmers, equipmentOwners, admins, verifiedUsers, activeUsers }, recentUsers };
  } else {
    overview.modules = {
      equipment: { available: false, reason: 'Equipment management is scheduled for Phase 5.' },
      bookings: { available: true, reason: 'Rental requests and status tracking are available.' },
      marketplace: { available: false, reason: 'Marketplace features are scheduled for later phases.' }
    };
  }

  response.json({ status: 'ok', overview });
}
