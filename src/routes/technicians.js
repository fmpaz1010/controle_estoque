// src/routes/technicians.js
const express = require('express');
const router = express.Router();
const { Technician, TechnicianStock, Part, sequelize } = require('../models'); // Adicionado Part e sequelize para o include
const { ValidationError } = require('sequelize');

// POST /api/technicians - Cadastrar novo técnico
router.post('/', async (req, res) => {
  try {
    const tech = await Technician.create(req.body);
    res.status(201).json(tech);
  } catch (err) {
    console.error("Erro ao criar técnico:", err);
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.errors.map(e => e.message).join(', ') });
    }
    res.status(400).json({ error: 'Erro ao cadastrar técnico: ' + err.message });
  }
});

// GET /api/technicians - Listar técnicos
router.get('/', async (req, res) => {
  try {
    const whereClause = {};
    if (req.query.active === 'true') {
        whereClause.active = true;
    } else if (req.query.active === 'false') {
        whereClause.active = false;
    }
    // Se nenhum filtro 'active' for fornecido, lista todos (ativos e inativos)
    // Para listar apenas ativos por padrão se nenhum filtro for passado:
    // if (req.query.active === undefined) whereClause.active = true;

    const techs = await Technician.findAll({ where: whereClause });
    res.json(techs);
  } catch (err) {
    console.error("Erro ao listar técnicos:", err);
    res.status(500).json({ error: 'Erro interno ao buscar técnicos.' });
  }
});

// GET /api/technicians/:id - Buscar um técnico específico
router.get('/:id', async (req, res) => {
    try {
        const tech = await Technician.findByPk(req.params.id);
        if (!tech) {
            return res.status(404).json({ error: 'Técnico não encontrado.' });
        }
        res.json(tech);
    } catch (err) {
        console.error(`Erro ao buscar técnico ${req.params.id}:`, err);
        res.status(500).json({ error: 'Erro interno ao buscar técnico.' });
    }
});


// PUT /api/technicians/:id - Atualizar um técnico
router.put('/:id', async (req, res) => {
  try {
    const [updated] = await Technician.update(req.body, {
      where: { technician_id: req.params.id }
    });
    if (!updated) {
      return res.status(404).json({ error: 'Técnico não encontrado para atualizar.' });
    }
    const updatedTech = await Technician.findByPk(req.params.id);
    res.json(updatedTech);
  } catch (err) {
    console.error(`Erro ao atualizar técnico ${req.params.id}:`, err);
     if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.errors.map(e => e.message).join(', ') });
    }
    res.status(500).json({ error: 'Erro interno ao atualizar técnico.' });
  }
});

// DELETE /api/technicians/:id - Inativar um técnico
router.delete('/:id', async (req, res) => {
  try {
    const [updated] = await Technician.update({ active: false }, {
         where: { technician_id: req.params.id }
    });
     if (!updated) {
       return res.status(404).json({ error: 'Técnico não encontrado para inativar.' });
     }
     res.status(204).send();
  } catch (err) {
    console.error(`Erro ao processar inativação do técnico ${req.params.id}:`, err);
    res.status(500).json({ error: 'Erro interno ao processar solicitação.' });
  }
});


// Rota para ver estoque do técnico
// GET /api/technicians/:id/stock
router.get('/:id/stock', async (req, res) => {
  try {
      const technicianId = req.params.id;
      if (isNaN(parseInt(technicianId))) {
        return res.status(400).json({ error: 'ID do técnico inválido.' });
      }

      const stocks = await TechnicianStock.findAll({
        where: { technician_id: technicianId },
        include: [
          {
            model: Part,
            as: 'Part', // <<< CORREÇÃO: Usar o alias definido na associação
            attributes: ['part_id', 'sku', 'description', 'unit_price', 'category'] // Especificar atributos desejados da Peça
          }
          // Você também pode querer incluir o Técnico aqui se precisar de mais detalhes dele,
          // embora já esteja filtrando por technician_id.
          // {
          //   model: Technician,
          //   as: 'Technician',
          //   attributes: ['name', 'email']
          // }
        ],
        order: [ // Opcional: ordenar o estoque, por exemplo, pela descrição da peça
          [sequelize.literal('"Part"."description"'), 'ASC']
          // Ou: [ { model: Part, as: 'Part' }, 'description', 'ASC' ] // Forma mais explícita se o literal não funcionar
        ]
      });

      if (!stocks) {
        //findAll retorna array vazio se nada for encontrado, não null.
        //Se quiser tratar o caso de técnico sem estoque:
        return res.json([]); // Retorna array vazio se o técnico não tiver estoque
      }
      res.json(stocks);
  } catch (err) {
       console.error(`Erro ao buscar estoque do técnico ${req.params.id}:`, err);
       // Verifica se é um erro de eager loading para dar uma mensagem mais específica
       if (err.name === 'SequelizeEagerLoadingError') {
           return res.status(500).json({ error: 'Erro na configuração da consulta de estoque.', details: err.message });
       }
       res.status(500).json({ error: 'Erro interno ao buscar estoque do técnico.' });
  }
});

module.exports = router;