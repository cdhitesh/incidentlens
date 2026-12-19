import * as analysisService from '../services/analysis.service.js';

export async function createAnalysis(req, res) {
  res.status(201).json(await analysisService.analyzeIncident(req.valid.params.id));
}

export async function decideAnalysis(req, res) {
  res.json(await analysisService.decideAnalysis(req.valid.params.id, req.valid.body.decision));
}
