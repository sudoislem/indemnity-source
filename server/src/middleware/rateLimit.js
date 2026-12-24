import rateLimit from 'express-rate-limit';
import { AppError } from '../utils/errors.js';

function createLimiter(windowMinutes, max, code) {
  return rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res, next) => {
      next(new AppError(429, code, 'Too many requests. Try again later.'));
    }
  });
}

export const apiLimiter = createLimiter(15, 600, 'RATE_LIMITED');
export const authLimiter = createLimiter(15, 40, 'AUTH_RATE_LIMITED');
export const signUpLimiter = createLimiter(60, 15, 'AUTH_RATE_LIMITED');
export const contactLimiter = createLimiter(60, 5, 'CONTACT_RATE_LIMITED');
