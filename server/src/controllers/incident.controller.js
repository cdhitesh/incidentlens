import * as incidentService from '../services/incident.service.js';

export async function listIncidents(req, res) {
  res.json(await incidentService.listIncidents(req.valid.query));
}

export async function getIncident(req, res) {
  res.json(await incidentService.getIncidentById(req.valid.params.id));
}

export async function updateStatus(req, res) {
  res.json(await incidentService.updateStatus(req.valid.params.id, req.valid.body.status));
}

export async function addNote(req, res) {
  res.status(201).json(await incidentService.addNote(req.valid.params.id, req.valid.body.text));
}
