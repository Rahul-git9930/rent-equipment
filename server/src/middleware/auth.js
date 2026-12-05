import User from '../models/User.js';
import { verifyAccessToken } from '../utils/authTokens.js';
import { AppError } from '../utils/AppError.js';

export async function requireAuth(request, _response, next) {
  try {
    const header = request.get('authorization');
    if (!header?.startsWith('Bearer ')) throw new AppError('Authentication required.', 401);

    const payload = verifyAccessToken(header.slice(7));
    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) throw new AppError('User account is unavailable.', 401);

    request.user = user;
    next();
  } catch (error) {
    next(error instanceof AppError ? error : new AppError('Invalid or expired authentication token.', 401));
  }
}

export function requireRoles(...roles) {
  return (request, _response, next) => {
    if (!request.user || !roles.includes(request.user.role)) {
      return next(new AppError('You do not have permission to access this resource.', 403));
    }
    next();
  };
}
