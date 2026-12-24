import { AppError } from '../utils/errors.js';

export function validate(schema, source = 'body') {
  return (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const fields = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join('.') || 'form';
        if (!fields[key]) {
          fields[key] = issue.message;
        }
      }
      return next(new AppError(400, 'VALIDATION_ERROR', 'Some fields need your attention', fields));
    }
    req[source] = result.data;
    return next();
  };
}
