import { Router } from 'express';
import * as controller from '../controllers/stats.controller.js';

const router = Router();

// No input, so there is nothing to validate.
router.get('/', controller.getStats);

export default router;
