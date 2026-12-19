import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { createDeploymentSchema, listDeploymentsSchema } from '../validators/deployment.validators.js';
import * as controller from '../controllers/deployment.controller.js';

const router = Router();

router.post('/', validate({ body: createDeploymentSchema }), controller.createDeployment);
router.get('/', validate({ query: listDeploymentsSchema }), controller.listDeployments);

export default router;
