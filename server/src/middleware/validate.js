import { AppError } from '../utils/AppError.js';

const PARTS = ['params', 'query', 'body'];

// Checks req.params, req.query and req.body with Zod schemas.
// Clean values go to req.valid so controllers never read unchecked input.
export const validate = (schemas) => (req, res, next) => {
  const details = [];
  req.valid = {};

  for (const part of PARTS) {
    if (!schemas[part]) continue;
    const result = schemas[part].safeParse(req[part]);
    if (result.success) {
      req.valid[part] = result.data;
    } else {
      for (const issue of result.error.issues) {
        details.push({ location: part, path: issue.path.join('.'), message: issue.message });
      }
    }
  }

  if (details.length > 0) {
    return next(new AppError(400, 'VALIDATION_ERROR', 'Request validation failed', details));
  }
  next();
};
