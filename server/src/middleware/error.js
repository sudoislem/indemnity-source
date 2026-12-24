import multer from 'multer';
import { config } from '../config.js';
import { AppError } from '../utils/errors.js';

export function notFound(req, res, next) {
  next(new AppError(404, 'NOT_FOUND', 'Route not found'));
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }
  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong on our side';
  let details;
  if (err instanceof AppError) {
    status = err.status;
    code = err.code;
    message = err.message;
    details = err.details;
  } else if (err instanceof multer.MulterError) {
    status = 400;
    code = err.code === 'LIMIT_FILE_SIZE' ? 'PHOTO_TOO_LARGE' : 'UPLOAD_ERROR';
    message = err.code === 'LIMIT_FILE_SIZE' ? 'Each photo must be 2 MB or smaller' : 'Photo upload failed';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request is too large';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    code = 'INVALID_JSON';
    message = 'Request body is not valid JSON';
  } else if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
    status = 400;
    code = 'UPLOAD_ERROR';
    message = 'Too many photos';
  }
  const payload = {
    error: {
      code,
      message
    }
  };
  if (details) {
    payload.error.details = details;
  }
  if (status >= 500) {
    console.error(JSON.stringify({
      level: 'error',
      msg: 'request_failed',
      requestId: req.id,
      method: req.method,
      path: req.originalUrl,
      code,
      error: err.message
    }));
  }
  if (config.isProduction && status >= 500) {
    payload.error.message = 'Something went wrong on our side';
  }
  res.status(status).json(payload);
}
