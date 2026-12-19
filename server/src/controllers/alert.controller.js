import { ingestAlert } from '../services/alert.service.js';

export async function createAlert(req, res) {
  const result = await ingestAlert(req.valid.body);
  res.status(201).json(result);
}
