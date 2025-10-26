// src/routes/stock.js
const express = require('express');
const { Stock, StockMovement, Part, Client, Technician, TechnicianStock, QuarantinedPart, sequelize } = require('../models');
const router = express.Router();

// --- Funções Helper (mantidas como antes) ---
async function adjustMainStock(part_id, qty, state, isEntry, options = {}) {
  const { transaction } = options;
  const [st] = await Stock.findOrCreate({
    where: { part_id, state },
    defaults: { quantity: 0 },
    transaction
  });
  const currentQuantity = parseInt(st.quantity, 10) || 0;
  const adjustment = parseInt(qty, 10);
  st.quantity = currentQuantity + (isEntry ? adjustment : -adjustment);
  if (st.quantity < 0) st.quantity = 0;
  await st.save({ transaction });
  return st;
}

async function adjustTechnicianStock(technician_id, part_id, qty, isEntry, options = {}) {
    const { transaction } = options;
    const adjustment = parseInt(qty, 10);
    if (isNaN(adjustment) || adjustment <= 0) {
        throw new Error("Quantidade inválida fornecida para adjustTechnicianStock");
    }
    const [techStock] = await TechnicianStock.findOrCreate({
        where: { technician_id, part_id },
        defaults: { quantity: 0 },
        transaction
    });
    const currentQuantity = parseInt(techStock.quantity, 10) || 0;
    if (!isEntry && currentQuantity < adjustment) {
        throw new Error(`Estoque bom insuficiente para técnico ${technician_id}, peça ${part_id}. Necessário: ${adjustment}, Disponível: ${currentQuantity}`);
    }
    techStock.quantity = currentQuantity + (isEntry ? adjustment : -adjustment);
    if (techStock.quantity < 0) techStock.quantity = 0;
    await techStock.save({ transaction });
    console.log(`Estoque bom ajustado para tech ${technician_id}, part ${part_id}: ${techStock.quantity}`);
    return techStock;
}

async function checkClientActive(client_id) {
    if (!client_id) return { active: true }; // Permite client_id nulo se a lógica permitir
    const client = await Client.findByPk(client_id);
    if (!client || !client.active) {
        return { active: false, error: `Cliente ${client_id} não encontrado ou inativo.` };
    }
    return { active: true, client };
}

async function checkTechnicianActiveById(technician_id) {
    if (!technician_id || isNaN(parseInt(technician_id, 10))) {
         return { active: false, error: 'ID do técnico inválido ou não fornecido.' };
    }
    const technician = await Technician.findByPk(parseInt(technician_id, 10));
    if (!technician || !technician.active) {
        return { active: false, error: `Técnico ${technician_id} não encontrado ou inativo.` };
    }
    return { active: true, technician };
}

async function checkTechnicianActive(locationString) {
    if (locationString && locationString.startsWith('Estoque técnico ')) {
        const techId = parseInt(locationString.replace('Estoque técnico ', ''), 10);
        const techCheck = await checkTechnicianActiveById(techId);
        if (!techCheck.active) {
             return { active: false, error: techCheck.error };
        }
        return { active: true };
    }
    return { active: true };
}

// --- ROTAS ---

// POST /api/stock/entry
router.post('/entry', async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const { part_id, client_id, quantity, value, destination, state } = req.body;
    const entryQuantity = parseInt(quantity, 10);
    const entryValue = value !== undefined && value !== null ? parseFloat(value) : null; // Este é o valor unitário da entrada

    if (!part_id || !entryQuantity || entryQuantity <= 0 || !destination) {
      await transaction.rollback(); return res.status(400).json({ error: 'Campos obrigatórios (Produto, Quantidade > 0, Destino) faltando.' });
    }
    if (entryValue === null || entryValue < 0) { // Valor unitário da entrada deve ser >= 0
        await transaction.rollback(); return res.status(400).json({ error: 'Valor unitário da entrada inválido ou não fornecido.' });
    }
    if(client_id) {
        const clientCheck = await checkClientActive(client_id);
        if (!clientCheck.active) { await transaction.rollback(); return res.status(400).json({ error: clientCheck.error }); }
    }
    const techCheckDestination = await checkTechnicianActive(destination);
    if (!techCheckDestination.active) { await transaction.rollback(); return res.status(400).json({ error: techCheckDestination.error }); }

    const origin = 'Matriz';
    const actualState = state || 'Bom';

    if (destination === 'Matriz') {
        await adjustMainStock(part_id, entryQuantity, actualState, true, { transaction });
    } else if (destination.startsWith('Estoque técnico ')) {
         if (actualState !== 'Bom') {
            await transaction.rollback();
            return res.status(400).json({ error: 'Entrada para técnico só pode ser de peças com estado "Bom".' });
         }
        const techId = parseInt(destination.replace('Estoque técnico ', ''), 10);
        await adjustTechnicianStock(techId, part_id, entryQuantity, true, { transaction });
    } else {
         await transaction.rollback();
         return res.status(400).json({ error: 'Destino de entrada inválido.' });
    }

    // No StockMovement, o campo 'value' para ENTRY armazena o valor unitário daquela entrada específica.
    const mv = await StockMovement.create({
      part_id,
      client_id: client_id || null,
      quantity: entryQuantity,
      value: entryValue, // Armazena o VALOR UNITÁRIO da entrada
      origin,
      destination,
      state: actualState,
      type: 'ENTRY'
    }, { transaction });

    // Atualiza o unit_price da peça na tabela Part com o valor desta última entrada
    if (entryValue !== null) { // Garante que entryValue não é nulo
        const part = await Part.findByPk(part_id, { transaction });
        if (part) {
            part.unit_price = entryValue;
            await part.save({ transaction });
        }
    }

    await transaction.commit();
    res.status(201).json(mv);
  } catch (err) {
    await transaction.rollback();
    console.error('Erro ao registrar entrada:', err);
    res.status(500).json({ error: 'Erro interno ao registrar entrada.' });
  }
 });

// POST /api/stock/exit
router.post('/exit', async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const { part_id, client_id, quantity, origin, destination, state } = req.body;
    const exitQuantity = parseInt(quantity, 10);

    if (!part_id || !exitQuantity || exitQuantity <= 0 || !origin || !destination || !state || !client_id) {
      await transaction.rollback();
      return res.status(400).json({ error: 'Campos obrigatórios (Produto, Cliente, Quantidade > 0, Origem, Destino, Estado) faltando para saída.' });
    }
    // ... (restante da lógica de validação e ajuste de estoque como antes) ...
    let stockAvailable = false;
    if (origin === 'Matriz') {
        const stockItem = await Stock.findOne({ where: { part_id, state }, transaction });
        if (stockItem && parseInt(stockItem.quantity, 10) >= exitQuantity) {
            stockAvailable = true;
            await adjustMainStock(part_id, exitQuantity, state, false, { transaction });
        }
    } else if (origin.startsWith('Estoque técnico ')) {
        const techId = parseInt(origin.replace('Estoque técnico ', ''), 10);
        if (isNaN(techId)) {
             await transaction.rollback(); return res.status(400).json({ error: 'Origem de estoque técnico inválida.' });
        }
        if (state === 'Bom') {
             await adjustTechnicianStock(techId, part_id, exitQuantity, false, { transaction });
             stockAvailable = true;
        } else {
            const quarantinedItem = await QuarantinedPart.findOne({ where: { technician_id: techId, part_id }, transaction });
            if (quarantinedItem && parseInt(quarantinedItem.quantity, 10) >= exitQuantity) {
                stockAvailable = true;
                quarantinedItem.quantity = parseInt(quarantinedItem.quantity, 10) - exitQuantity;
                if (quarantinedItem.quantity <= 0) {
                    await quarantinedItem.destroy({ transaction });
                } else {
                    await quarantinedItem.save({ transaction });
                }
            }
        }
    } else { stockAvailable = true; }

    if (!stockAvailable) {
        await transaction.rollback();
        return res.status(400).json({ error: `Estoque insuficiente (${state}) na origem ${origin} para esta peça.` });
    }

    const part = await Part.findByPk(part_id, { attributes: ['unit_price'], transaction });
    const unitPrice = part ? parseFloat(part.unit_price) || 0 : 0; // Usa o preço atual da peça para valorizar a saída
    const totalValueForMovement = unitPrice * exitQuantity;

    const mv = await StockMovement.create({
      part_id,
      client_id,
      quantity: exitQuantity,
      value: totalValueForMovement, // Armazena o VALOR TOTAL da saída
      origin,
      destination,
      state,
      type: 'EXIT'
    }, { transaction });

    await transaction.commit();
    res.status(201).json(mv);
  } catch (err) {
    await transaction.rollback();
    console.error('Erro ao registrar saída:', err);
    if (err.message.startsWith('Estoque bom insuficiente')) {
         return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Erro interno ao registrar saída.' });
  }
});

// POST /api/stock/transfer
router.post('/transfer', async (req, res) => {
    const transaction = await sequelize.transaction();
    try {
        const { part_id, quantity, origin, destination, state, client_id } = req.body;
        const transferQuantity = parseInt(quantity, 10);

        // ... (validações como antes) ...
        if (!part_id || !transferQuantity || transferQuantity <= 0 || !origin || !destination || !state || !client_id) {
             await transaction.rollback(); return res.status(400).json({ error: 'Campos obrigatórios (Produto, Cliente, Quantidade > 0, Origem, Destino, Estado) faltando.' });
        }
        if (origin === destination) {
             await transaction.rollback(); return res.status(400).json({ error: 'Origem e Destino não podem ser iguais.' });
        }
        if (!['Bom', 'Ruim'].includes(state)) {
             await transaction.rollback(); return res.status(400).json({ error: 'Estado inválido.' });
        }
        const isOriginTech = origin.startsWith('Estoque técnico ');
        const isDestTech = destination.startsWith('Estoque técnico ');
        if ((isOriginTech || isDestTech) && state !== 'Bom') {
             await transaction.rollback();
             return res.status(400).json({ error: `Transferência envolvendo técnico só pode ser de peças com estado 'Bom'. Use a Quarentena para peças ruins.` });
        }
        if (! (origin === 'Matriz' || isOriginTech) ) { await transaction.rollback(); return res.status(400).json({ error: 'Origem inválida.' }); }
        if (! (destination === 'Matriz' || isDestTech) ) { await transaction.rollback(); return res.status(400).json({ error: 'Destino inválido.' }); }
        const clientCheck = await checkClientActive(client_id);
        if (!clientCheck.active) { await transaction.rollback(); return res.status(400).json({ error: clientCheck.error }); }
        const techCheckOrigin = await checkTechnicianActive(origin);
        if (!techCheckOrigin.active) { await transaction.rollback(); return res.status(400).json({ error: techCheckOrigin.error }); }
        const techCheckDestination = await checkTechnicianActive(destination);
        if (!techCheckDestination.active) { await transaction.rollback(); return res.status(400).json({ error: techCheckDestination.error }); }


        if (origin === 'Matriz') {
            const stockItem = await Stock.findOne({ where: { part_id, state }, transaction });
            if (!stockItem || parseInt(stockItem.quantity, 10) < transferQuantity) {
                await transaction.rollback(); return res.status(400).json({ error: `Estoque insuficiente (${state}) na origem ${origin}.` });
            }
            await adjustMainStock(part_id, transferQuantity, state, false, { transaction });
        } else {
            const techId = parseInt(origin.replace('Estoque técnico ', ''), 10);
            await adjustTechnicianStock(techId, part_id, transferQuantity, false, { transaction });
        }
        if (destination === 'Matriz') {
             await adjustMainStock(part_id, transferQuantity, state, true, { transaction });
        } else {
            const techId = parseInt(destination.replace('Estoque técnico ', ''), 10);
            await adjustTechnicianStock(techId, part_id, transferQuantity, true, { transaction });
        }

        const part = await Part.findByPk(part_id, { attributes: ['unit_price'], transaction });
        const unitPrice = part ? parseFloat(part.unit_price) || 0 : 0; // Usa o preço atual da peça para valorizar a transferência
        const totalValueForMovement = unitPrice * transferQuantity;

        const mv = await StockMovement.create({
            part_id,
            quantity: transferQuantity,
            origin,
            destination,
            state,
            client_id,
            value: totalValueForMovement, // Armazena o VALOR TOTAL da transferência
            type: 'TRANSFER'
        }, { transaction });

        await transaction.commit();
        res.status(201).json(mv);
    } catch (err) {
        await transaction.rollback();
        console.error('Erro ao registrar transferência:', err);
        if (err.message.startsWith('Estoque bom insuficiente')) {
             return res.status(400).json({ error: err.message });
        }
        res.status(500).json({ error: 'Erro interno ao registrar transferência.' });
    }
 });

// POST /api/stock/quarantine
router.post('/quarantine', async (req, res) => {
    const transaction = await sequelize.transaction();
    try {
        const { technician_id, part_id, quantity, reason, client_id } = req.body;
        const quarantineQuantity = parseInt(quantity, 10);

        if (!technician_id || !part_id || !quarantineQuantity || quarantineQuantity <= 0 || !client_id) {
            await transaction.rollback();
            return res.status(400).json({ error: 'Campos obrigatórios (Técnico, Peça, Cliente, Quantidade > 0) faltando.' });
        }
        // ... (validações e lógica como antes) ...
        const techCheck = await checkTechnicianActiveById(technician_id);
        if (!techCheck.active) {
            await transaction.rollback(); return res.status(400).json({ error: techCheck.error });
        }
        const clientCheck = await checkClientActive(client_id);
        if (!clientCheck.active) {
            await transaction.rollback(); return res.status(400).json({ error: clientCheck.error });
        }
        const technicianLocation = `Estoque técnico ${technician_id}`;
        await adjustTechnicianStock(technician_id, part_id, quarantineQuantity, false, { transaction });
        const [quarantinedItem, created] = await QuarantinedPart.findOrCreate({
            where: { technician_id, part_id },
            defaults: { quantity: quarantineQuantity, reason: reason || null, status: 'Aguardando Devolução', client_id: client_id }, // Adiciona client_id aqui
            transaction
        });
        if (!created) {
            quarantinedItem.quantity = (parseInt(quarantinedItem.quantity, 10) || 0) + quarantineQuantity;
            if (reason) quarantinedItem.reason = reason;
            // Se a peça em quarentena já existe, você pode decidir se atualiza o client_id ou não.
            // quarantinedItem.client_id = client_id;
            await quarantinedItem.save({ transaction });
        }

        const part = await Part.findByPk(part_id, { attributes: ['unit_price'], transaction });
        const unitPrice = part ? parseFloat(part.unit_price) || 0 : 0; // Usa o preço atual da peça
        const totalValueForMovement = unitPrice * quarantineQuantity;

        const movement = await StockMovement.create({
            part_id,
            client_id,
            quantity: quarantineQuantity,
            value: totalValueForMovement, // Armazena o VALOR TOTAL do movimento de quarentena
            origin: technicianLocation,
            destination: 'Quarentena',
            state: 'Ruim',
            type: 'QUARANTINE',
        }, { transaction });

        await transaction.commit();
        res.status(201).json({ quarantinedItem, movement });
    } catch (err) {
        await transaction.rollback();
        console.error('Erro ao mover peça para quarentena:', err);
        if (err.message.startsWith('Estoque bom insuficiente')) {
             return res.status(400).json({ error: err.message });
        }
        res.status(500).json({ error: 'Erro interno ao mover peça para quarentena.' });
    }
});

// GET /api/stock/movements - Lista todas as movimentações
router.get('/movements', async (req, res) => {
  try {
    const movements = await StockMovement.findAll({
      include: [
        { model: Part, as: 'Part', attributes: ['description', 'sku', 'unit_price'] }, // unit_price aqui é o PREÇO ATUAL da peça
        { model: Client, as: 'Client', attributes: ['name'] },
      ],
      order: [['timestamp', 'DESC']]
    });

    const formattedMovements = movements.map(move => {
        const moveJson = move.toJSON();
        let calculatedTotalValue = null;

        // O campo 'value' no StockMovement armazena:
        // - Para 'ENTRY': o valor unitário da peça NO MOMENTO DAQUELA ENTRADA.
        // - Para 'EXIT', 'TRANSFER', 'QUARANTINE': o valor total do movimento (qtd * preço_atual_da_peça).

        if (moveJson.type === 'ENTRY') {
            // Para entradas, o valor total é quantidade * valor_unitario_da_entrada
            if (moveJson.value !== null && moveJson.quantity !== null) {
                calculatedTotalValue = parseFloat(moveJson.value) * parseInt(moveJson.quantity, 10);
            }
        } else {
            // Para outros tipos, o 'value' já é o valor total do movimento
            if (moveJson.value !== null) {
                calculatedTotalValue = parseFloat(moveJson.value);
            }
        }

        return {
            movement_id: moveJson.movement_id,
            quantity: moveJson.quantity,
            // 'value_at_movement': moveJson.value, // Valor unitário (para ENTRY) ou total (para outros) como estava no DB
            total_value: calculatedTotalValue, // VALOR TOTAL CALCULADO CORRETAMENTE
            origin: moveJson.origin,
            destination: moveJson.destination,
            state: moveJson.state,
            type: moveJson.type,
            timestamp: moveJson.timestamp,
            part_description: moveJson.Part?.description || '?',
            part_sku: moveJson.Part?.sku || 'N/A',
            // Se precisar do preço unitário ATUAL da peça para referência (não o preço do movimento de entrada)
            // current_part_unit_price: moveJson.Part?.unit_price,
            client_name: moveJson.Client?.name || 'N/A',
            client_id: moveJson.client_id,
            part_id: moveJson.part_id,
        };
    });
    res.json(formattedMovements);
  } catch (err) {
    console.error('Erro ao buscar movimentações:', err);
    res.status(500).json({ error: 'Erro interno ao buscar movimentações.' });
  }
});

// GET /api/stock/summary (mantido como antes, pois já calcula o valor total corretamente)
router.get('/summary', async (req, res) => {
    try {
        const mainStock = await Stock.findAll({ attributes: ['part_id', 'quantity', 'state'] });
        const technicianGoodStock = await TechnicianStock.findAll({
            attributes: ['technician_id', 'part_id', 'quantity'],
            include: [{ model: Technician, as: 'Technician', attributes: ['name', 'technician_id'], where: { active: true } }]
        });
        const quarantinedStock = await QuarantinedPart.findAll({
             attributes: ['technician_id', 'part_id', 'quantity', 'status'],
             include: [{ model: Technician, as: 'Technician', attributes: ['name', 'technician_id'], where: { active: true } }]
        });
        const partsDetails = await Part.findAll({
            attributes: ['part_id', 'description', 'sku', 'unit_price']
        });
        const partsMap = partsDetails.reduce((map, part) => { map[part.part_id] = part.toJSON(); return map; }, {});
        const stockSummary = {};

        const ensureSummaryItem = (partId) => {
            if (!stockSummary[partId]) {
                const part = partsMap[partId];
                stockSummary[partId] = {
                    part_id: partId, total_quantity_good: 0, total_quantity_bad: 0,
                    total_quantity_overall: 0, total_value: 0, breakdown: [],
                    part_description: part ? part.description : '?',
                    part_sku: part ? part.sku : '?',
                    unit_price: part ? parseFloat(part.unit_price) || 0 : 0
                };
            }
            return stockSummary[partId];
        };

        mainStock.forEach(item => {
            const summaryItem = ensureSummaryItem(item.part_id);
            const quantity = parseInt(item.quantity, 10) || 0;
            const unitPrice = summaryItem.unit_price;
            const value = quantity * unitPrice;
            summaryItem.total_quantity_overall += quantity;
            if (item.state === 'Bom') summaryItem.total_quantity_good += quantity;
            else if (item.state === 'Ruim') summaryItem.total_quantity_bad += quantity;
            summaryItem.breakdown.push({ location: 'Matriz', quantity: quantity, state: item.state, value: value });
        });

        technicianGoodStock.forEach(item => {
            if (!item.Technician) return;
            const summaryItem = ensureSummaryItem(item.part_id);
            const quantity = parseInt(item.quantity, 10) || 0;
            const unitPrice = summaryItem.unit_price;
            const value = quantity * unitPrice;
            const techName = item.Technician.name;
            summaryItem.total_quantity_overall += quantity;
            summaryItem.total_quantity_good += quantity;
            summaryItem.breakdown.push({ location: `Téc: ${techName}`, quantity: quantity, state: 'Bom', value: value });
        });

        quarantinedStock.forEach(item => {
             if (!item.Technician) return;
             const summaryItem = ensureSummaryItem(item.part_id);
             const quantity = parseInt(item.quantity, 10) || 0;
             const unitPrice = summaryItem.unit_price;
             const value = quantity * unitPrice;
             const techName = item.Technician.name;
             summaryItem.total_quantity_overall += quantity;
             summaryItem.total_quantity_bad += quantity;
             summaryItem.breakdown.push({
                 location: `Quarentena Téc: ${techName}`, quantity: quantity, state: 'Ruim',
                 status_quarantine: item.status || 'N/A', value: value
             });
        });

        const formattedSummary = Object.values(stockSummary).map(item => {
             item.total_value = item.breakdown.reduce((sum, detail) => sum + (detail.value || 0), 0);
             item.breakdown.sort((a, b) => a.location.localeCompare(b.location));
             return item;
         }).sort((a, b) => (a.part_description || '').localeCompare(b.part_description || ''));
        res.json(formattedSummary);
    } catch (err) {
        console.error('Erro ao buscar resumo do estoque:', err);
        res.status(500).json({ error: 'Erro interno ao buscar resumo do estoque.' });
    }
});

// PUT /api/stock/movements/:id (mantido como antes)
router.put('/movements/:id', async (req, res) => {
    const movementId = req.params.id;
    const { part_id, movement_id, timestamp, ...updatedData } = req.body;
    if (!movementId) return res.status(400).json({ error: 'ID da movimentação não fornecido.' });
    const transaction = await sequelize.transaction();
    try {
        const movement = await StockMovement.findByPk(movementId, { transaction });
        if (!movement) {
            await transaction.rollback();
            return res.status(404).json({ error: 'Movimentação não encontrada.' });
        }
        if (updatedData.client_id) {
             const clientCheck = await checkClientActive(updatedData.client_id);
             if (!clientCheck.active) { await transaction.rollback(); return res.status(400).json({ error: clientCheck.error });}
        }
        if (updatedData.origin) {
             const techCheckOrigin = await checkTechnicianActive(updatedData.origin);
             if (!techCheckOrigin.active) { await transaction.rollback(); return res.status(400).json({ error: techCheckOrigin.error });}
        }
        if (updatedData.destination) {
             const techCheckDestination = await checkTechnicianActive(updatedData.destination);
             if (!techCheckDestination.active) { await transaction.rollback(); return res.status(400).json({ error: techCheckDestination.error });}
        }
        await movement.update(updatedData, { transaction });
        await transaction.commit();
        const updatedMovement = await StockMovement.findByPk(movementId, {
             include: [
                 { model: Part, as: 'Part', attributes: ['description', 'sku', 'unit_price'] },
                 { model: Client, as: 'Client', attributes: ['name'] }
             ]
        });
        const moveJson = updatedMovement.toJSON();
        // Recalcula o total_value para a resposta, da mesma forma que no GET /movements
        let calculatedTotalValue = null;
        if (moveJson.type === 'ENTRY') {
            if (moveJson.value !== null && moveJson.quantity !== null) {
                calculatedTotalValue = parseFloat(moveJson.value) * parseInt(moveJson.quantity, 10);
            }
        } else {
            if (moveJson.value !== null) {
                calculatedTotalValue = parseFloat(moveJson.value);
            }
        }
         const formattedResult = {
            movement_id: moveJson.movement_id, quantity: moveJson.quantity,
            total_value: calculatedTotalValue, // Usa o valor recalculado
            origin: moveJson.origin, destination: moveJson.destination,
            state: moveJson.state, type: moveJson.type, timestamp: moveJson.timestamp,
            part_description: moveJson.Part?.description || '?', part_sku: moveJson.Part?.sku || 'N/A',
            client_name: moveJson.Client?.name || 'N/A', client_id: moveJson.client_id,
            part_id: moveJson.part_id,
        };
        res.json(formattedResult);
    } catch (err) {
        await transaction.rollback();
        console.error(`Erro ao atualizar movimentação ${movementId}:`, err);
        res.status(500).json({ error: 'Erro interno ao atualizar movimentação.' });
    }
});

// DELETE /api/stock/movements/:id (mantido como antes)
router.delete('/movements/:id', async (req, res) => {
    const movementId = req.params.id;
    if (!movementId) return res.status(400).json({ error: 'ID da movimentação não fornecido.' });
    const transaction = await sequelize.transaction();
    try {
        const deletedCount = await StockMovement.destroy({ where: { movement_id: movementId }, transaction });
        if (deletedCount === 0) {
            await transaction.rollback();
            return res.status(404).json({ error: 'Movimentação não encontrada.' });
        }
        await transaction.commit();
        res.status(204).send();
    } catch (err) {
        await transaction.rollback();
        console.error(`Erro ao excluir movimentação ${movementId}:`, err);
        res.status(500).json({ error: 'Erro interno ao excluir movimentação.' });
    }
});

module.exports = router;