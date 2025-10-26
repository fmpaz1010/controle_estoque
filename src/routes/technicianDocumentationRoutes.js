// server/src/routes/technicianDocumentationRoutes.js
const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
const { TechnicianDocumentation, Technician, DocumentationCatalog } = require('../models');

// GET all docs or by filters
router.get('/', async (req, res, next) => {
  try {
    const { technician_id, documentation_catalog_id, type, activation_date, expiry_date } = req.query;
    const where = {};
    if (technician_id) where.technician_id = technician_id;
    if (documentation_catalog_id) where.documentation_catalog_id = documentation_catalog_id;
    if (type) where.type = type;
    if (activation_date) where.activation_date = activation_date;
    if (expiry_date) where.expiry_date = expiry_date;

    const docs = await TechnicianDocumentation.findAll({
      where,
      include: [
        { model: Technician, as: 'Technician', attributes: ['name', 'city'] },
        { model: DocumentationCatalog, as: 'DocumentationCatalog', attributes: ['catalog_id', 'description', 'type'] }
      ]
    });
    res.json(docs);
  } catch (err) {
    next(err);
  }
});

// POST create
router.post('/', async (req, res, next) => {
  try {
    console.log('REQ.BODY em create:', req.body);
    const payload = req.body;
    const doc = await TechnicianDocumentation.create(payload);
    res.status(201).json(doc);
  } catch (err) {
    next(err);
  }
});

// PUT update documentation
router.put('/:id', async (req, res, next) => {
  try {
    console.log('REQ.BODY em update:', req.body);
    const { id } = req.params;
    const [updated] = await TechnicianDocumentation.update(req.body, { where: { id } });
    if (!updated) return res.status(404).json({ error: 'Documento não encontrado' });
    const doc = await TechnicianDocumentation.findByPk(id, {
      include: [
        { model: Technician, as: 'Technician', attributes: ['name', 'city'] },
        { model: DocumentationCatalog, as: 'DocumentationCatalog', attributes: ['catalog_id', 'description', 'type'] }
      ]
    });
    res.json(doc);
  } catch (err) {
    next(err);
  }
});

// DELETE remove documentation
router.delete('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    const deleted = await TechnicianDocumentation.destroy({ where: { id } });
    if (!deleted) return res.status(404).json({ error: 'Documento não encontrado' });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
