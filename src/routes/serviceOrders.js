// server/src/routes/serviceOrders.js

const express = require('express');
const axios = require('axios');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
// >>> CORREÇÃO: Descomentando a importação do controller <<<
const serviceOrdersController = require('../controllers/serviceOrdersController'); 
const { ServiceOrder, Technician, Client, OrganizacaoOS, sequelize } = require('../models');

async function calcDistance(origem, destino) {
  const key = process.env.BING_API_KEY;
  if (!key) {
    console.error('Chave da API do Bing Maps não configurada.');
    return null;
  }
  const wp0 = encodeURIComponent(`${origem}, Brasil`);
  const wp1 = encodeURIComponent(`${destino}, Brasil`);
  const url = `https://dev.virtualearth.net/REST/v1/Routes/Driving?wp.0=${wp0}&wp.1=${wp1}&optmz=distance&key=${key}`;
  try {
    const resp = await axios.get(url);
    const resources = resp.data.resourceSets?.[0]?.resources;
    if (!resources?.length || resources[0].travelDistance == null) {
      console.warn(`Resposta inesperada da API Bing para ${origem} -> ${destino}:`, resp.data);
      return null;
    }
    return resources[0].travelDistance;
  } catch (apiError) {
    console.error(`Erro na API Bing para ${origem} -> ${destino}:`, apiError.message);
    return null;
  }
}

// GET /api/serviceorders - Listar todas as Ordens de Serviço
router.get('/', authMiddleware, async (req, res, next) => { // Adicionado authMiddleware se aplicável
  try {
    const orders = await ServiceOrder.findAll({
      include: [
        { model: Client, as: 'client', attributes: ['client_id', 'name'] },
        { model: OrganizacaoOS, as: 'organizacao', attributes: ['id', 'nome_cliente_origem'], required: false },
        { model: Technician, as: 'technician', attributes: ['technician_id', 'name', 'city'] }
      ],
      order: [['order_id', 'DESC']]
    });
    res.json(orders);
  } catch (err) {
    console.error("Erro DETALHADO em GET /api/serviceorders:", err);
    next(err);
  }
});

// GET /api/serviceorders/:id/distance - Calcular distância para uma OS
router.get('/:id/distance', authMiddleware, async (req, res, next) => { // Adicionado authMiddleware
  try {
    const order = await ServiceOrder.findByPk(req.params.id, {
      include: [{ model: Technician, as: 'technician', attributes: ['city'] }]
    });
    if (!order) {
        return res.status(404).json({ error: 'Ordem não encontrada' });
    }
    if (!order.city || !order.technician?.city) {
      return res.json({ km: null }); // Retorna null se não houver dados para cálculo
    }
    const km = await calcDistance(order.technician.city, order.city);
    res.json({ km });
  } catch (err) {
    console.error(`Erro ao calcular distância (endpoint) para OS ${req.params.id}:`, err.message);
    res.status(500).json({ error: 'Erro ao calcular distância', km: null }); // Envia erro 500
  }
});


// POST /api/serviceorders - CRIAR ou ATUALIZAR Ordem de Serviço (lógica UPSERT)
router.post('/', authMiddleware, async (req, res, next) => {
  const transaction = await sequelize.transaction();
  try {
    const data = { ...req.body };
    let serviceOrderInstance;
    let httpStatus = 201; // Created
    let action = 'created';
    let skippedDueToStatus = false;

    const uniqueIdentifier = data.protocol ? String(data.protocol).trim() : null;
    console.log(`[IMPORT CSV] Processando OS com protocolo: ${uniqueIdentifier}`);

    if (!data.client_id) {
        await transaction.rollback();
        return res.status(400).json({ error: "client_id (Cliente Principal) é obrigatório." });
    }
    if (!data.organizacao_os_id && data.nome_cliente_ofs) {
        console.warn(`[IMPORT CSV] OS ${uniqueIdentifier} veio com nome_cliente_ofs mas sem organizacao_os_id.`);
    }

    if (uniqueIdentifier) {
      serviceOrderInstance = await ServiceOrder.findOne({
        where: { protocol: uniqueIdentifier },
        transaction
      });
    }

    if (serviceOrderInstance) {
      action = 'updated';
      httpStatus = 200;

      console.log(`[IMPORT CSV] OS ${uniqueIdentifier} encontrada no DB. Status lido do DB: '${serviceOrderInstance.status}'. Verificando se é 'Aberta'.`);

      if (serviceOrderInstance.status !== 'Aberta') {
        console.log(`[IMPORT CSV] OS ${uniqueIdentifier} (Status DB: '${serviceOrderInstance.status}') NÃO SERÁ ATUALIZADA. Status não é 'Aberta'.`);
        action = 'skipped_due_to_status';
        skippedDueToStatus = true;
      } else {
        console.log(`[IMPORT CSV] OS ${uniqueIdentifier} (Status DB: 'Aberta') PODE ser atualizada. Verificando alterações...`);
        const allowedUpdates = {
          client_id: data.client_id ? parseInt(data.client_id) : serviceOrderInstance.client_id,
          organizacao_os_id: data.organizacao_os_id ? parseInt(data.organizacao_os_id) : serviceOrderInstance.organizacao_os_id,
          technician_id: data.technician_id ? parseInt(data.technician_id) : (data.hasOwnProperty('technician_id') && data.technician_id === null ? null : serviceOrderInstance.technician_id),
          city: data.city,
          uf: data.uf,
          service_type: data.service_type,
          ticket: data.ticket,
          placa: data.placa,
          responsible_name: data.responsible_name,
          responsible_phone: data.responsible_phone,
          description: data.description,
          ofs_creation_date: data.ofs_creation_date || null,
          scheduled_date: data.scheduled_date || null,
          address: data.address,
          // Não atualizamos 'status' aqui para manter a regra de só atualizar OS 'Aberta'
        };

        const fieldsToUpdate = {};
        let hasChanges = false;
        for (const key in allowedUpdates) {
          if (data.hasOwnProperty(key)) {
              if (serviceOrderInstance[key] !== allowedUpdates[key] || 
                 (allowedUpdates[key] !== undefined && serviceOrderInstance[key] === null && allowedUpdates[key] !== null) ) {
                   fieldsToUpdate[key] = allowedUpdates[key] === '' && (key === 'ticket' || key === 'placa' || key === 'responsible_name' || key === 'responsible_phone' || key === 'address') ? null : allowedUpdates[key];
                   hasChanges = true;
              }
          }
        }
        
        if (hasChanges) {
          console.log(`[IMPORT CSV] Atualizando OS ${uniqueIdentifier} (Status: Aberta) com dados:`, JSON.stringify(fieldsToUpdate));
          await serviceOrderInstance.update(fieldsToUpdate, { transaction });
        } else {
          action = 'no_changes_needed_open';
          console.log(`[IMPORT CSV] OS ${uniqueIdentifier} (Status: Aberta): Nenhuma alteração necessária.`);
        }
      }
    } else {
      action = 'created';
      httpStatus = 201;
      console.log(`[IMPORT CSV] OS ${uniqueIdentifier} não encontrada no DB. Criando nova OS.`);
      const createData = {
        client_id: parseInt(data.client_id),
        organizacao_os_id: data.organizacao_os_id ? parseInt(data.organizacao_os_id) : null,
        protocol: uniqueIdentifier,
        technician_id: data.technician_id ? parseInt(data.technician_id) : null,
        city: data.city, uf: data.uf, service_type: data.service_type,
        ticket: data.ticket || null, placa: data.placa || null,
        responsible_name: data.responsible_name || null, responsible_phone: data.responsible_phone || null,
        description: data.description,
        status: 'Aberta', // Novas OS são sempre 'Aberta' a partir do CSV
        ofs_creation_date: data.ofs_creation_date || null, scheduled_date: data.scheduled_date || null,
        address: data.address || null,
        // whatsapp_message_count e is_scheduled_confirmed usarão os defaults do modelo
      };
      serviceOrderInstance = await ServiceOrder.create(createData, { transaction });
      console.log(`[IMPORT CSV] OS ${uniqueIdentifier} criada com ID: ${serviceOrderInstance.order_id}`);
    }

    if (!skippedDueToStatus) {
        let kmNeedsUpdate = false;
        let kmToSet = serviceOrderInstance.km;
        const currentTechId = serviceOrderInstance.technician_id;
        const currentCity = serviceOrderInstance.city;

        if ((action === 'created' || (action === 'updated' && (data.hasOwnProperty('technician_id') || data.hasOwnProperty('city')))) && currentTechId && currentCity) {
            const tech = await Technician.findByPk(currentTechId, { attributes: ['city'], transaction });
            if (tech?.city) {
                const kmCalc = await calcDistance(tech.city, currentCity);
                if (kmCalc != null) {
                    const newKmValue = parseFloat(kmCalc).toFixed(2);
                    if (String(serviceOrderInstance.km) !== newKmValue) {
                        kmToSet = newKmValue;
                        kmNeedsUpdate = true;
                    }
                }
            }
        }
        if (kmNeedsUpdate) {
            console.log(`[IMPORT CSV] OS ${uniqueIdentifier}: Atualizando KM para ${kmToSet}.`);
            await serviceOrderInstance.update({ km: kmToSet }, { transaction });
        }
    }

    await transaction.commit();

    const finalServiceOrder = await ServiceOrder.findByPk(serviceOrderInstance.order_id, {
      include: [
        { model: Client, as: 'client', attributes: ['client_id', 'name'] },
        { model: OrganizacaoOS, as: 'organizacao', attributes: ['id', 'nome_cliente_origem'], required: false },
        { model: Technician, as: 'technician', attributes: ['technician_id', 'name', 'city'] }
      ]
    });

    console.log(`[IMPORT CSV] OS ${uniqueIdentifier} finalizada com action: '${action}'.`);
    res.status(httpStatus).json({ action: action, serviceOrder: finalServiceOrder });

  } catch (err) {
    await transaction.rollback();
    console.error(`[IMPORT CSV] Erro CRÍTICO no POST /api/serviceorders para protocolo ${req.body.protocol || 'N/A'}:`, err);
    if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeUniqueConstraintError') {
      return res.status(400).json({ error: err.errors.map(e => e.message).join(', ') });
    }
    next(err);
  }
});

// PUT /api/serviceorders/:id - Atualizar uma OS específica (pelo ID interno da OS)
router.put('/:id', authMiddleware, async (req, res, next) => {
  const transaction = await sequelize.transaction();
  try {
    const orderId = parseInt(req.params.id);
    if (isNaN(orderId)) {
        await transaction.rollback();
        return res.status(400).json({ error: 'ID da Ordem de Serviço inválido.' });
    }
    const order = await ServiceOrder.findByPk(orderId, { transaction });
    if (!order) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Ordem não encontrada' });
    }

    const origTechId = order.technician_id;
    const origCity = order.city;
    // const origUf = order.uf; // Se UF também afeta KM

    // Campos que podem ser atualizados por esta rota
    const { protocol, client_id, organizacao_os_id, open_date, ...dataToUpdate } = req.body;
    await order.update(dataToUpdate, { transaction });
    Object.assign(order, dataToUpdate); // Atualiza a instância local para cálculo de KM

    let kmToSet = order.km;
    let needsRecalc = false;
    if (dataToUpdate.hasOwnProperty('technician_id') || dataToUpdate.hasOwnProperty('city') /*|| dataToUpdate.hasOwnProperty('uf')*/) {
        needsRecalc = (order.technician_id !== origTechId || order.city !== origCity /*|| order.uf !== origUf*/);
    }

    if (needsRecalc && order.technician_id && order.city) {
      const tech = await Technician.findByPk(order.technician_id, { attributes: ['city'], transaction });
      if (tech?.city) {
        const newKm = await calcDistance(tech.city, order.city);
        kmToSet = newKm != null ? parseFloat(newKm).toFixed(2) : null;
      } else { kmToSet = null; }
      if (String(order.km) !== String(kmToSet)) {
        await order.update({ km: kmToSet }, { transaction });
      }
    } else if (dataToUpdate.hasOwnProperty('km') && String(order.km) !== String(dataToUpdate.km) && !needsRecalc ) {
       await order.update({ km: dataToUpdate.km }, { transaction });
    }

    await transaction.commit();
    const final = await ServiceOrder.findByPk(orderId, {
      include: [
        { model: Client, as: 'client', attributes: ['client_id', 'name'] },
        { model: OrganizacaoOS, as: 'organizacao', attributes: ['id', 'nome_cliente_origem'], required: false },
        { model: Technician, as: 'technician', attributes: ['technician_id', 'name', 'city'] }
      ]
    });
    res.json(final);
  } catch (err) {
    await transaction.rollback();
    console.error(`Erro no PUT /api/serviceorders/${req.params.id}:`, err);
    if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeUniqueConstraintError') {
      return res.status(400).json({ error: err.errors.map(e => e.message).join(', ') });
    }
    next(err);
  }
});

// Rota para Alternar Confirmação de Agendamento
router.put('/:id/toggle-schedule-confirmation', authMiddleware, async (req, res, next) => {
  const transaction = await sequelize.transaction();
  try {
    const orderId = parseInt(req.params.id);
    if (isNaN(orderId)) {
      await transaction.rollback();
      return res.status(400).json({ error: 'ID da Ordem de Serviço inválido.' });
    }
    const order = await ServiceOrder.findByPk(orderId, {
      transaction,
      include: [
        { model: Client, as: 'client', attributes: ['client_id', 'name'] },
        { model: OrganizacaoOS, as: 'organizacao', attributes: ['id', 'nome_cliente_origem'], required: false },
        { model: Technician, as: 'technician', attributes: ['technician_id', 'name', 'city'] }
      ]
    });
    if (!order) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Ordem de Serviço não encontrada.' });
    }
    if (order.status !== 'Agendada') {
      await transaction.rollback();
      return res.status(400).json({ error: 'A OS precisa estar com status "Agendada" para ter seu agendamento confirmado/desconfirmado.' });
    }
    order.is_scheduled_confirmed = !order.is_scheduled_confirmed;
    await order.save({ transaction });
    await transaction.commit();
    res.json(order);
  } catch (err) {
    await transaction.rollback();
    console.error(`Erro ao alternar confirmação de agendamento para OS ${req.params.id}:`, err);
    if (err.name === 'SequelizeValidationError') {
      return res.status(400).json({ error: err.errors.map(e => e.message).join(', ') });
    }
    next(err);
  }
});

// Rota para incrementar a contagem de mensagens do WhatsApp
router.post('/:id/increment-whatsapp-count', authMiddleware, async (req, res, next) => {
  const transaction = await sequelize.transaction();
  try {
    const orderId = parseInt(req.params.id);
    if (isNaN(orderId)) {
      await transaction.rollback();
      return res.status(400).json({ error: 'ID da Ordem de Serviço inválido.' });
    }
    const order = await ServiceOrder.findByPk(orderId, { transaction });
    if (!order) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Ordem de Serviço não encontrada.' });
    }
    order.whatsapp_message_count = (order.whatsapp_message_count || 0) + 1;
    await order.save({ transaction });
    await transaction.commit();
    res.json({
      message: 'Contagem de mensagens do WhatsApp incrementada com sucesso.',
      order_id: order.order_id,
      whatsapp_message_count: order.whatsapp_message_count
    });
  } catch (err) {
    await transaction.rollback();
    console.error(`Erro ao incrementar contagem de WhatsApp para OS ${req.params.id}:`, err);
    next(err);
  }
});

// PUT /api/serviceorders/:id/finalize - Finalizar uma OS
// A lógica de transação deve estar DENTRO do serviceOrdersController.finalize
router.put('/:id/finalize', authMiddleware, serviceOrdersController.finalize); // <<< ESTA LINHA CAUSA O ERRO SE O CONTROLLER NÃO ESTIVER CORRETAMENTE IMPORTADO/DEFINIDO

// DELETE /api/serviceorders/:id - Excluir uma OS
router.delete('/:id', authMiddleware, async (req, res, next) => {
  const transaction = await sequelize.transaction();
  try {
    const orderId = parseInt(req.params.id);
    if (isNaN(orderId)) {
        await transaction.rollback();
        return res.status(400).json({ error: 'ID da Ordem de Serviço inválido.' });
    }
    const deleted = await ServiceOrder.destroy({
      where: { order_id: orderId },
      transaction
    });
    if (!deleted) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Ordem não encontrada' });
    }
    await transaction.commit();
    res.status(204).end();
  } catch (err) {
    await transaction.rollback();
    console.error("Erro em DELETE /api/serviceorders/:id:", err);
    next(err);
  }
});

module.exports = router;
