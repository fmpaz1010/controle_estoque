const express = require('express');
const { DocumentationCatalog } = require('../models');
const router = express.Router();

// Listar catálogo
router.get('/', async (req, res) => {
  const items = await DocumentationCatalog.findAll({ order: [['type'], ['description']] });
  res.json(items);
});

// Criar item
router.post('/', async (req, res) => {
  const { description, type } = req.body;
  const item = await DocumentationCatalog.create({ description, type });
  res.status(201).json(item);
});

// Atualizar item
router.put('/:id', async (req, res) => {
  const { description, type } = req.body;
  await DocumentationCatalog.update({ description, type }, { where: { catalog_id: req.params.id } });
  const updated = await DocumentationCatalog.findByPk(req.params.id);
  res.json(updated);
});

// Excluir
router.delete('/:id', async (req, res) => {
  await DocumentationCatalog.destroy({ where: { catalog_id: req.params.id } });
  res.status(204).send();
});

module.exports = router;
