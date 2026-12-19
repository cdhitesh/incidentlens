import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { createAlertSchema } from '../validators/alert.validators.js';
import { createAlert } from '../controllers/alert.controller.js';

const router = Router();

router.post('/', validate({ body: createAlertSchema }), createAlert);

export default router;
