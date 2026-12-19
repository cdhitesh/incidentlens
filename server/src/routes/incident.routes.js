import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import {
  incidentIdSchema,
  listIncidentsSchema,
  updateStatusSchema,
  addNoteSchema,
  decideAnalysisSchema,
} from '../validators/incident.validators.js';
import * as controller from '../controllers/incident.controller.js';
import * as analysisController from '../controllers/analysis.controller.js';

const router = Router();

router.get('/', validate({ query: listIncidentsSchema }), controller.listIncidents);
router.get('/:id', validate({ params: incidentIdSchema }), controller.getIncident);
router.patch('/:id/status', validate({ params: incidentIdSchema, body: updateStatusSchema }), controller.updateStatus);
router.post('/:id/notes', validate({ params: incidentIdSchema, body: addNoteSchema }), controller.addNote);
router.post('/:id/analysis', validate({ params: incidentIdSchema }), analysisController.createAnalysis);
router.patch(
  '/:id/analysis',
  validate({ params: incidentIdSchema, body: decideAnalysisSchema }),
  analysisController.decideAnalysis,
);

export default router;
