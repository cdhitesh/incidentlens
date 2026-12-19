import { AppError } from '../utils/AppError.js';

// Turns every error into: { error: { code, message, details }, requestId }
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong';
  let details = null;

  if (err instanceof AppError) {
    ({ status, code, message, details } = err);
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    code = 'INVALID_JSON';
    message = 'Request body is not valid JSON';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request body is larger than 100kb';
  }

  // Unexpected errors are logged with the stack. The client only gets a generic message.
  if (status === 500) req.log.error({ err }, 'Unhandled error');

  res.status(status).json({ error: { code, message, details }, requestId: req.id });
}
