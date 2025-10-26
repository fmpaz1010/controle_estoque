// src/routes/reportsRoutes.js
const express = require('express');
const router = express.Router();
const { Op } = require('sequelize');
// Certifique-se de que ServiceType está importado aqui
const { ServiceOrder, Client, Technician, ServiceOrderMaterial, Part, OrganizacaoOS, ServiceType } = require('../models');
const authMiddleware = require('../middleware/authMiddleware');

// Função auxiliar para extrair tipo e subtipo (pode ser movida para um utils se usada em mais lugares)
const extractServiceTypeParts = (serviceTypeString) => {
    if (!serviceTypeString || typeof serviceTypeString !== 'string') {
        return { mainServiceType: '', subServiceType: '' };
    }
    const parts = serviceTypeString.split(' - ');
    const mainServiceType = parts[0]?.trim() || '';
    let subServiceType = '(Nenhum)'; // Padrão se não houver subtipo explícito
    if (parts.length > 1 && parts[1]?.trim()) {
        subServiceType = parts[1].trim();
    }
    return { mainServiceType, subServiceType };
};


// Rota para Relatório de Fechamento de OS
router.get('/service-closures', authMiddleware, async (req, res, next) => {
    try {
        const { startDate, endDate, executionStatus, clientId, technicianId } = req.query;

        const whereClause = {
            [Op.or]: [
                { status: 'Concluída' },
                { status: 'Cancelada' }
            ]
        };
        const dateFilter = {};

        if (startDate) {
            const start = new Date(startDate);
            start.setUTCHours(0, 0, 0, 0);
            dateFilter[Op.gte] = start;
        }
        if (endDate) {
            const end = new Date(endDate);
            end.setUTCHours(23, 59, 59, 999);
            dateFilter[Op.lte] = end;
        }

        if (Object.keys(dateFilter).length > 0) {
            whereClause.close_date = dateFilter;
        }

        if (executionStatus) {
            whereClause.execution_status = executionStatus;
        }
        if (clientId) {
            whereClause.client_id = parseInt(clientId);
        }
        if (technicianId) {
            whereClause.technician_id = parseInt(technicianId);
        }

        console.log('[Reports API] Filtros aplicados:', JSON.stringify(whereClause, null, 2));

        const serviceOrdersRaw = await ServiceOrder.findAll({
            where: whereClause,
            include: [
                { model: Client, as: 'client', attributes: ['client_id', 'name'], required: false },
                { model: Technician, as: 'technician', attributes: ['technician_id', 'name'], required: false },
                { model: OrganizacaoOS, as: 'organizacao', attributes: ['id', 'nome_cliente_origem'], required: false },
                {
                    model: ServiceOrderMaterial,
                    as: 'usedMaterials',
                    required: false,
                    attributes: ['quantity_used'], // Apenas a quantidade é necessária para esta regra
                    include: [{
                        model: Part,
                        as: 'partUsed',
                        attributes: ['sku', 'description'] // Nome (description) e SKU da peça
                    }]
                }
                // Não vamos incluir ServiceType diretamente aqui se a ligação é por string.
                // Vamos buscar o valor do serviço após esta query.
            ],
            order: [['close_date', 'DESC'], ['order_id', 'DESC']],
            raw: false, // Importante para poder usar .toJSON() e manipular associações
            nest: true, // Ajuda a aninhar os includes corretamente
        });
        
        // Mapear para adicionar custo do serviço e tipos extraídos
        const serviceOrdersWithCost = await Promise.all(serviceOrdersRaw.map(async (osInstance) => {
            const os = osInstance.toJSON(); // Converte a instância Sequelize para um objeto JS plano
            let serviceCost = null;
            
            const { mainServiceType, subServiceType } = extractServiceTypeParts(os.service_type);

            if (mainServiceType) {
                const serviceTypeEntry = await ServiceType.findOne({
                    where: {
                        type: mainServiceType,
                        subtype: subServiceType // Se não houver subtipo, extractServiceTypeParts retorna '(Nenhum)'
                    },
                    attributes: ['service_value']
                });
                if (serviceTypeEntry) {
                    serviceCost = serviceTypeEntry.service_value;
                } else {
                     console.warn(`[Reports API] Valor de serviço não encontrado para OS ID ${os.order_id} com tipo: '${mainServiceType}' e subtipo: '${subServiceType}'`);
                }
            }

            return {
                ...os,
                service_cost: serviceCost,
                main_service_type_extracted: mainServiceType,
                sub_service_type_extracted: (subServiceType === '(Nenhum)' || !subServiceType) ? '-' : subServiceType,
            };
        }));

        console.log(`[Reports API] ${serviceOrdersWithCost.length} OS encontradas e processadas para os filtros.`);
        res.json(serviceOrdersWithCost);

    } catch (error) {
        console.error("[Reports API] Erro ao gerar relatório de fechamento de OS:", error);
        next(error); // Passa o erro para o próximo middleware de tratamento de erro
    }
});

module.exports = router;
