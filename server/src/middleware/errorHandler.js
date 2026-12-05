export function errorHandler(error, request, response, _next) {
  const isMalformedJson = error instanceof SyntaxError && 'body' in error;
  const isDatabaseUnavailable = (error.name === 'MongooseError' && error.message.includes('buffering timed out')) || ['MongooseServerSelectionError', 'MongoNetworkError'].includes(error.name);
  const isInvalidDatabaseId = error.name === 'CastError';
  const isDatabaseValidation = error.name === 'ValidationError';
  const isDuplicateRecord = error.code === 11000;
  const isPublicServiceError = error.name === 'AppError' && [502, 503].includes(error.statusCode);
  const statusCode = isMalformedJson || isInvalidDatabaseId || isDatabaseValidation ? 400 : isDuplicateRecord ? 409 : isDatabaseUnavailable ? 503 : (error.statusCode || 500);
  const message = isMalformedJson ? 'Request body contains invalid JSON.' : isInvalidDatabaseId ? 'Invalid resource ID.' : isDatabaseValidation ? 'Some submitted fields are invalid.' : isDuplicateRecord ? 'A record with this value already exists.' : isDatabaseUnavailable ? 'Database is unavailable.' : (statusCode >= 500 && !isPublicServiceError ? 'Internal server error' : error.message);
  if (statusCode >= 500) console.error(`[${request.id}] ${error.name}: ${error.message}`);
  const payload = {
    status: 'error',
    message,
    requestId: request.id
  };

  if (error.details && statusCode < 500) payload.details = error.details;
  if (isDatabaseValidation) payload.details = Object.fromEntries(Object.entries(error.errors).map(([field, issue]) => [field, issue.message]));
  if (process.env.NODE_ENV !== 'production' && statusCode >= 500) payload.error = error.message;

  response.status(statusCode).json(payload);
}
