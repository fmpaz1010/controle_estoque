// Arquivo: src/routes/indicators.js (Versão Completa e Corrigida)
const express = require('express');

// --- IMPORTAÇÕES ---
// Modelos e instância do Sequelize (verifique se todos necessários estão em models/index.js)
const {
    ServiceOrder,
    Stock,
    Part,
    Client,
    Technician,
    TechnicianStock,
    QuarantinedPart,
    sequelize // Instância configurada do Sequelize vinda do models/index.js
} = require('../models');

// Operadores do Sequelize (importados diretamente da biblioteca)
const { Op } = require('sequelize');
//   ^^^^^^^^^ Garantindo a importação correta de Op

const router = express.Router();

// --- ROTA PRINCIPAL DO DASHBOARD ---
// GET /api/indicators/dashboard
router.get('/dashboard', async (req, res) => {
    console.log(`[${new Date().toISOString()}] Recebida requisição GET /api/indicators/dashboard`);
    try {
        // --- 1. Contagem OS por Status ---
        console.log('Calculando contagem de OS por status...');
        const osCountsResult = await ServiceOrder.findAll({
            attributes: ['status', [sequelize.fn('COUNT', sequelize.col('status')), 'count']],
            group: ['status'],
            raw: true
        });
        const osStatusCounts = osCountsResult.reduce((acc, item) => {
            if (item.status) acc[item.status] = parseInt(item.count, 10);
            return acc;
        }, {});
        console.log('Contagem OS por status:', osStatusCounts);

        // --- 2. Idade Média OS (baseado em ofs_creation_date) ---
        console.log('Calculando idade média das OS (OFS)...');
        const ofsDatesResult = await ServiceOrder.findAll({
            attributes: ['ofs_creation_date'],
            where: {
                ofs_creation_date: { [Op.ne]: null } // Usando Op importado corretamente
            },
            raw: true
        });
        let averageOfsAgeDays = 0;
        const validOfsDates = ofsDatesResult
            .map(order => new Date(order.ofs_creation_date))
            .filter(date => !isNaN(date.getTime())); // Filtra datas inválidas

        if (validOfsDates.length > 0) {
            const now = new Date();
            const totalAgeMillis = validOfsDates.reduce((sum, date) => sum + (now - date), 0);
            const avgAgeMillis = totalAgeMillis / validOfsDates.length;
            averageOfsAgeDays = Math.round(avgAgeMillis / (1000 * 60 * 60 * 24));
        }
        console.log(`Idade média calculada (OFS): ${averageOfsAgeDays} dias`);

        // --- 3 & 4. Valor Total Consolidado do Estoque (Bom e Ruim) ---
        console.log('Calculando valor total consolidado do estoque...');
        // 3.1. Buscar todos os preços das peças
        const parts = await Part.findAll({ attributes: ['part_id', 'unit_price'], raw: true });
        const priceMap = parts.reduce((map, part) => {
            map[part.part_id] = parseFloat(part.unit_price) || 0;
            return map;
        }, {});

        // 3.2. Objeto para guardar totais por peça e estado
        const partTotals = {}; // Formato: { part_id: { Bom: quantity, Ruim: quantity } }

        // 3.3. Somar estoque da Matriz (tabela Stock)
        const mainStock = await Stock.findAll({ attributes: ['part_id', 'quantity', 'state'], raw: true });
        mainStock.forEach(item => {
            const partId = item.part_id;
            const state = item.state;
            const qty = parseInt(item.quantity, 10) || 0;
            if (!partTotals[partId]) partTotals[partId] = { Bom: 0, Ruim: 0 };
            partTotals[partId][state] += qty;
        });

        // 3.4. Somar estoque dos Técnicos (Bom - tabela TechnicianStock)
        const techStockGood = await TechnicianStock.findAll({ attributes: ['part_id', 'quantity'], raw: true });
        techStockGood.forEach(item => {
            const partId = item.part_id;
            const qty = parseInt(item.quantity, 10) || 0;
            if (!partTotals[partId]) partTotals[partId] = { Bom: 0, Ruim: 0 };
            partTotals[partId]['Bom'] += qty;
        });

        // 3.5. Somar estoque dos Técnicos (Ruim/Quarentena - tabela QuarantinedPart)
        const techStockBad = await QuarantinedPart.findAll({ attributes: ['part_id', 'quantity'], raw: true });
        techStockBad.forEach(item => {
            const partId = item.part_id;
            const qty = parseInt(item.quantity, 10) || 0;
            if (!partTotals[partId]) partTotals[partId] = { Bom: 0, Ruim: 0 };
            partTotals[partId]['Ruim'] += qty;
        });
         console.log('Quantidades totais por peça/estado:', JSON.stringify(partTotals));


        // 3.6. Calcular valores totais finais (Bom e Ruim)
        let totalValueGood = 0;
        let totalValueBad = 0;
        for (const partId in partTotals) {
            const price = priceMap[partId] || 0;
            totalValueGood += (partTotals[partId]['Bom'] || 0) * price;
            totalValueBad += (partTotals[partId]['Ruim'] || 0) * price;
        }
        console.log(`Valor total Bom calculado: ${totalValueGood}`);
        console.log(`Valor total Ruim calculado: ${totalValueBad}`);

        // --- 5. Contagem de Técnicos Ativos ---
        console.log('Calculando contagem de técnicos ativos...');
        const activeTechniciansCount = await Technician.count({ where: { active: true }});
        console.log('Técnicos ativos:', activeTechniciansCount);

        // --- 6. Novas OS nos Últimos 30 Dias (Contagem Diária) ---
        console.log('Calculando contagem diária de OS (últimos 30d)...');
        const today = new Date();
        const date30DaysAgo = new Date(today);
        date30DaysAgo.setDate(today.getDate() - 30);
        date30DaysAgo.setHours(0, 0, 0, 0);

        console.log(`Buscando OS abertas desde (objeto Date): ${date30DaysAgo.toISOString()}`);
        const newOsLast30DaysResult = await ServiceOrder.findAll({
            attributes: [
                // Use DATE() ou equivalente do seu banco de dados
                [sequelize.fn('DATE', sequelize.col('open_date')), 'open_day'],
                [sequelize.fn('COUNT', sequelize.col('order_id')), 'count']
            ],
            where: {
                open_date: {
                    [Op.gte]: date30DaysAgo // Usando Op importado corretamente
                }
            },
            group: [sequelize.fn('DATE', sequelize.col('open_date'))],
            order: [[sequelize.fn('DATE', sequelize.col('open_date')), 'ASC']],
            raw: true
        });
        console.log(`Resultado da contagem de OS por dia (últimos 30d):`, newOsLast30DaysResult);

        // --- Monta o objeto de resposta final ---
        const dashboardData = {
            osStatusCounts: osStatusCounts,
            averageOfsAgeDays: averageOfsAgeDays,
            totalStockValueGood: totalValueGood, // Valor Total Bom (Consolidado)
            totalStockValueBad: totalValueBad,   // Valor Total Ruim (Consolidado)
            activeTechnicians: activeTechniciansCount,
            newOsLast30Days: newOsLast30DaysResult
        };

        console.log(`[${new Date().toISOString()}] Dados do dashboard preparados e sendo enviados.`);
        res.json(dashboardData); // Envia o objeto completo

    } catch (err) {
        console.error(`[${new Date().toISOString()}] Erro CRÍTICO ao buscar dados do dashboard:`, err);
        res.status(500).json({ error: "Erro interno ao carregar indicadores.", details: err.message });
    }
});

module.exports = router;