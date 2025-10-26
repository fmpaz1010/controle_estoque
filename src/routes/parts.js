// src/routes/parts.js
const express = require('express');
const { Part, StockMovement, sequelize } = require('../models'); // StockMovement e sequelize podem não ser necessários se não usados diretamente aqui.
const { UniqueConstraintError, ValidationError } = require('sequelize');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware'); // Importa o middleware

// Aplicar o middleware a todas as rotas de /api/parts
// Se algumas rotas de peças devem ser públicas, aplique o middleware individualmente.
router.use(authMiddleware); // TODAS AS ROTAS ABAIXO ESTARÃO PROTEGIDAS

// GET /api/parts — lista todas as peças com valor e última data de entrada
router.get('/', async (req, res) => {
  try {
    // req.user estará disponível aqui se você precisar saber quem fez a requisição
    // console.log('Usuário buscando peças:', req.user);
    const parts = await Part.findAll({
      attributes: [
        'part_id',
        'sku',
        'description',
        'unit_price',
        'category',
        [
          sequelize.literal(`(
            SELECT MAX(timestamp)
            FROM stock_movements AS sm
            WHERE
              sm.part_id = "Part"."part_id" AND
              sm.type = 'ENTRY'
          )`),
          'lastEntryDate'
        ]
      ],
      order: [['description', 'ASC']]
    });
    const formattedParts = parts.map(part => part.toJSON());
    res.json(formattedParts);
  } catch (err) {
    console.error('Erro ao buscar peças com detalhes:', err);
    res.status(500).json({ error: 'Erro ao buscar peças com detalhes' });
  }
});

// POST /api/parts — cria nova peça
router.post('/', async (req, res) => {
  try {
    const newPart = await Part.create(req.body);
    res.status(201).json(newPart);
  } catch (err) {
    console.error('Erro ao criar peça:', err);
    if (err instanceof UniqueConstraintError) {
      return res.status(400).json({ error: 'SKU já cadastrado' });
    }
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.errors.map(e => e.message).join(', ') });
    }
    res.status(500).json({ error: 'Erro ao criar peça' });
  }
});

// PUT /api/parts/:id — atualiza dados de uma peça
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const [updated] = await Part.update(req.body, { where: { part_id: id } });
    if (!updated) {
      return res.status(404).json({ error: 'Peça não encontrada' });
    }
    const updatedPart = await Part.findByPk(id);
    res.json(updatedPart);
  } catch (err) {
    console.error('Erro ao atualizar peça:', err);
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.errors.map(e => e.message).join(', ') });
    }
    res.status(500).json({ error: 'Erro ao atualizar peça' });
  }
});

// DELETE /api/parts/:id — exclui peça
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  try {
    // Adicionar verificação de permissão aqui se necessário, ex:
    // if (req.user.role !== 'admin') {
    //   return res.status(403).json({ error: 'Apenas administradores podem excluir peças.' });
    // }
    const deleted = await Part.destroy({ where: { part_id: id } });
    if (!deleted) {
      return res.status(404).json({ error: 'Peça não encontrada' });
    }
    res.status(204).send();
  } catch (err) {
    console.error('Erro ao excluir peça:', err);
    res.status(500).json({ error: 'Erro ao excluir peça' });
  }
});

module.exports = router;