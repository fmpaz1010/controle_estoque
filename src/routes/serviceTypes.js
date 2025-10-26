// src/routes/serviceTypes.js
const express = require('express');
const { ServiceType } = require('../models');
const { UniqueConstraintError, ValidationError } = require('sequelize');
const router = express.Router();

// --- Rota GET /api/servicetypes --- (Não precisa mudar, Sequelize inclui o novo campo)
router.get('/', async (req, res) => {
  try {
    const serviceTypes = await ServiceType.findAll({
      order: [
        ['type', 'ASC'],
        ['subtype', 'ASC']
      ],
    });
    res.json(serviceTypes);
  } catch (err) {
    console.error('Erro ao buscar tipos de serviço:', err);
    res.status(500).json({ error: 'Erro interno ao buscar tipos de serviço.' });
  }
});

// --- Rota POST /api/servicetypes --- (Modificada)
// Cria um novo tipo/subtipo de serviço
router.post('/', async (req, res) => {
  // Pega type, subtype E service_value do corpo da requisição
  const { type, subtype, service_value } = req.body; // <<< MODIFICADO

  if (!type || typeof type !== 'string' || type.trim() === '') {
    return res.status(400).json({ error: 'O campo "type" é obrigatório.' });
  }

  const finalSubtype = (!subtype || typeof subtype !== 'string' || subtype.trim() === '')
                       ? '(Nenhum)'
                       : subtype.trim();
  const finalType = type.trim();
  // Converte service_value para número ou null
  const finalValue = (service_value !== undefined && service_value !== null && service_value !== '')
                     ? parseFloat(service_value)
                     : null;

  // Validação simples do valor (opcional)
  if (finalValue !== null && isNaN(finalValue)) {
      return res.status(400).json({ error: 'Valor do serviço inválido.' });
  }

  try {
    const newServiceType = await ServiceType.create({
      type: finalType,
      subtype: finalSubtype,
      service_value: finalValue // <<< MODIFICADO: Salva o valor
    });
    res.status(201).json(newServiceType);
  } catch (err) {
    console.error('Erro ao criar tipo de serviço:', err);
    if (err instanceof UniqueConstraintError) {
      return res.status(409).json({ error: `O tipo/subtipo "${finalType} - ${finalSubtype}" já existe.` });
    }
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.errors.map(e => e.message).join(', ') });
    }
    res.status(500).json({ error: 'Erro interno ao criar tipo de serviço.' });
  }
});

// --- Rota PUT /api/servicetypes/:id --- (Modificada)
// Atualiza um tipo/subtipo de serviço existente
router.put('/:id', async (req, res) => {
  const { id } = req.params;
  // Pega type, subtype E service_value do corpo da requisição
  const { type, subtype, service_value } = req.body; // <<< MODIFICADO

  if (!type || typeof type !== 'string' || type.trim() === '') {
    return res.status(400).json({ error: 'O campo "type" é obrigatório.' });
  }

  const finalSubtype = (!subtype || typeof subtype !== 'string' || subtype.trim() === '')
                       ? '(Nenhum)'
                       : subtype.trim();
  const finalType = type.trim();
  const finalValue = (service_value !== undefined && service_value !== null && service_value !== '')
                     ? parseFloat(service_value)
                     : null; // Permite definir como nulo

  if (finalValue !== null && isNaN(finalValue)) {
       return res.status(400).json({ error: 'Valor do serviço inválido.' });
  }


  try {
    const serviceType = await ServiceType.findByPk(id);
    if (!serviceType) {
      return res.status(404).json({ error: 'Tipo de serviço não encontrado.' });
    }

    // Atualiza os campos
    serviceType.type = finalType;
    serviceType.subtype = finalSubtype;
    serviceType.service_value = finalValue; // <<< MODIFICADO: Atualiza o valor

    await serviceType.save();

    res.json(serviceType);
  } catch (err) {
    console.error(`Erro ao atualizar tipo de serviço ${id}:`, err);
    if (err instanceof UniqueConstraintError) {
      return res.status(409).json({ error: `O tipo/subtipo "${finalType} - ${finalSubtype}" já existe.` });
    }
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.errors.map(e => e.message).join(', ') });
    }
    res.status(500).json({ error: 'Erro interno ao atualizar tipo de serviço.' });
  }
});

// --- Rota DELETE /api/servicetypes/:id --- (Sem alterações necessárias para esta feature)
router.delete('/:id', async (req, res) => {
  const { id } = req.params;
  console.log(`[API DELETE /servicetypes] Recebida requisição para excluir ID: ${id}`);

  if (!id || isNaN(parseInt(id))) {
      console.error(`[API DELETE /servicetypes] ID inválido recebido: ${id}`);
      return res.status(400).json({ error: 'ID inválido fornecido.' });
  }

  try {
    const deletedCount = await ServiceType.destroy({
      where: { id: parseInt(id) }
    });

    console.log(`[API DELETE /servicetypes] Resultado do Sequelize destroy para ID ${id}: deletedCount = ${deletedCount}`);

    if (deletedCount === 0) {
      console.warn(`[API DELETE /servicetypes] Nenhum tipo de serviço encontrado com ID ${id} para excluir.`);
      return res.status(404).json({ error: 'Tipo de serviço não encontrado.' });
    }

    console.log(`[API DELETE /servicetypes] Tipo de serviço com ID ${id} excluído com sucesso do banco.`);
    res.status(204).send();

  } catch (err) {
    console.error(`[API DELETE /servicetypes] Erro ao excluir tipo de serviço ID ${id}:`, err);
    if (err.name === 'SequelizeForeignKeyConstraintError') {
         console.error(`[API DELETE /servicetypes] Falha devido a chave estrangeira. O tipo de serviço ID ${id} está em uso.`);
         return res.status(409).json({ error: 'Este tipo de serviço está em uso e não pode ser excluído.' });
    }
    res.status(500).json({ error: 'Erro interno ao excluir tipo de serviço.' });
  }
});

module.exports = router;