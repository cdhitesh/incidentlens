import * as statsService from '../services/stats.service.js';

export async function getStats(req, res) {
  res.json(await statsService.getStats());
}
