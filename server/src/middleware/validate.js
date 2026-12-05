import { AppError } from '../utils/AppError.js';

export function validate(schema) {
  return (request, _response, next) => {
    const result = schema(request);
    if (!result.valid) {
      return next(new AppError('Request validation failed.', 400, result.errors));
    }
    next();
  };
}
