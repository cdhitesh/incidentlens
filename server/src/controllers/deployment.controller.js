import * as deploymentService from '../services/deployment.service.js';

export async function createDeployment(req, res) {
  res.status(201).json(await deploymentService.createDeployment(req.valid.body));
}

export async function listDeployments(req, res) {
  res.json(await deploymentService.listDeployments(req.valid.query));
}
