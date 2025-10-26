// 2. Ajuste as rotas para inativação em vez de exclusão física
// src/routes/clients.js
const express = require('express');
const { Client } = require('../models');
const router = express.Router();

// GET /api/clients?active=true/false — filtra por status
router.get('/', async (req, res) => {
  try {
    const where = {};
    if (req.query.active === 'true') where.active = true;
    else if (req.query.active === 'false') where.active = false;
    const list = await Client.findAll({ where });
    res.json(list);
  } catch (err) {
    console.error('Erro ao buscar clientes:', err);
    res.status(500).json({ error: 'Erro ao buscar clientes' });
  }
});

// POST /api/clients — cria novo com active=true por padrão
router.post('/', async (req, res) => {
  try {
    const newClient = await Client.create(req.body);
    res.status(201).json(newClient);
  } catch (err) {
    console.error('Erro ao criar cliente:', err);
    res.status(500).json({ error: 'Erro ao criar cliente' });
  }
});

// PUT /api/clients/:id — atualiza dados do cliente
router.put('/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const [updated] = await Client.update(req.body, { where: { client_id: id } });
    if (!updated) return res.status(404).json({ error: 'Cliente não encontrado' });
    const updatedClient = await Client.findByPk(id);
    res.json(updatedClient);
  } catch (err) {
    console.error('Erro ao atualizar cliente:', err);
    res.status(500).json({ error: 'Erro ao atualizar cliente' });
  }
});

// DELETE /api/clients/:id — apenas marca active=false
router.delete('/:id', async (req, res) => {
  try {
    const id = req.params.id;
    const [updated] = await Client.update({ active: false }, { where: { client_id: id } });
    if (!updated) return res.status(404).json({ error: 'Cliente não encontrado' });
    res.status(204).send();
  } catch (err) {
    console.error('Erro ao inativar cliente:', err);
    res.status(500).json({ error: 'Erro ao inativar cliente' });
  }
});

module.exports = router;