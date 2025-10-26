// src/controllers/serviceOrdersController.js

// --- IMPORTAÇÃO ÚNICA E CONSOLIDADA DOS MODELS ---
// Todos os modelos necessários para este controller devem ser listados aqui, uma única vez.
const {
    ServiceOrder,
    ServiceOrderMaterial,
    Part,
    Stock,
    TechnicianStock,
    Client,         // Adicionado se não estava
    Technician,     // Já estava na primeira linha
    OrganizacaoOS,  // Adicionado se não estava
    QuarantinedPart,// Já estava na primeira linha
    StockMovement,  // Já estava na primeira linha
    sequelize       // Já estava em ambas
} = require('../models');

// Função auxiliar para ajustar estoque
async function adjustStockOnFinalization(part_id, quantity_used, technician_id, transaction) {
    let stockAdjusted = false;
    let originStockDetail = technician_id ? `Técnico ID ${technician_id}` : 'Matriz';

    if (technician_id) {
        const techStock = await TechnicianStock.findOne({ where: { technician_id, part_id }, transaction });
        if (techStock && techStock.quantity >= quantity_used) {
            techStock.quantity -= quantity_used;
            await techStock.save({ transaction });
            console.log(`Baixa de ${quantity_used} da peça ${part_id} no estoque do ${originStockDetail}.`);
            stockAdjusted = true;
        } else {
            console.warn(`Estoque insuficiente para peça ${part_id} no ${originStockDetail} (Necessário: ${quantity_used}, Disponível: ${techStock ? techStock.quantity : 0}). Verificando Matriz.`);
            originStockDetail = 'Matriz'; // Prepara para tentar da Matriz
        }
    }

    // Se não foi ajustado no técnico (ou não há técnico), tenta Matriz
    if (!stockAdjusted) {
        // Assumindo que a baixa é sempre de peças em estado 'Bom'
        const mainStockItem = await Stock.findOne({ where: { part_id, state: 'Bom' }, transaction });
        if (mainStockItem && mainStockItem.quantity >= quantity_used) {
            mainStockItem.quantity -= quantity_used;
            await mainStockItem.save({ transaction });
            console.log(`Baixa de ${quantity_used} da peça ${part_id} no estoque da ${originStockDetail}.`);
            stockAdjusted = true;
        } else {
            const partInfo = await Part.findByPk(part_id, { attributes: ['sku'] });
            const sku = partInfo ? partInfo.sku : `ID ${part_id}`;
            const availableInMain = mainStockItem ? mainStockItem.quantity : 0;
            console.error(`Estoque (Bom) insuficiente da peça ${sku} na origem ${originStockDetail}. Necessário: ${quantity_used}, Disponível: ${availableInMain}`);
            throw new Error(`Estoque (Bom) insuficiente da peça ${sku} na origem ${originStockDetail}.`);
        }
    }

    if (!stockAdjusted) { // Segurança extra
         throw new Error(`Não foi possível ajustar o estoque para a peça ID ${part_id}. Operação de baixa falhou.`);
    }
}

// --- MÉTODO FINALIZE PRINCIPAL ---
// Este é o método que será exportado e usado pela rota.
exports.finalize = async (req, res, next) => {
  const { id } = req.params; // ID da Ordem de Serviço
  const {
    execution_status,    // String, ex: 'EXECUTED_WITH_PARTS'
    finalization_remarks,  // String, ex: "Veículo não estava no local."
    used_materials         // Array de objetos, ex: [{ part_id: 1, quantity_used: 2 }, ...]
  } = req.body;

  if (!execution_status) {
    return res.status(400).json({ error: "O status de execução é obrigatório para finalizar a OS." });
  }
  if (execution_status === 'EXECUTED_WITH_PARTS' && (!Array.isArray(used_materials) /* removido || used_materials.length === 0, pois pode ser uma finalização com peças mas sem consumo imediato ou peças não listadas */)) {
    // Ajuste: Se for EXECUTED_WITH_PARTS mas a lista vier vazia, apenas logar um aviso, mas permitir finalizar.
    // A obrigatoriedade de enviar a lista se EXECUTED_WITH_PARTS pode ser tratada no frontend ou aqui com um erro se a regra for estrita.
    // Por ora, vamos permitir, mas logar.
    if (!Array.isArray(used_materials) || used_materials.length === 0) {
        console.warn(`OS #${id} finalizada como EXECUTED_WITH_PARTS, mas nenhuma lista de materiais foi fornecida ou está vazia.`);
    }
  }

  const transaction = await sequelize.transaction();

  try {
    const serviceOrder = await ServiceOrder.findByPk(id, { transaction });
    if (!serviceOrder) {
      await transaction.rollback();
      return res.status(404).json({ error: 'Ordem de Serviço não encontrada.' });
    }

    if (serviceOrder.status === 'Concluída' || serviceOrder.status === 'Cancelada') {
        await transaction.rollback();
        return res.status(400).json({ error: `OS #${id} já está ${serviceOrder.status} e não pode ser finalizada novamente.` });
    }

    let finalStatus = 'Concluída';
    if (execution_status.startsWith('NOT_EXECUTED')) {
        finalStatus = 'Cancelada';
    }
    
    serviceOrder.status = finalStatus;
    serviceOrder.close_date = new Date();
    serviceOrder.execution_status = execution_status;
    serviceOrder.finalization_remarks = finalization_remarks || null;
    
    await serviceOrder.save({ transaction });
    console.log(`OS #${id} atualizada para status: ${finalStatus}, execution_status: ${execution_status}`);

    if (execution_status === 'EXECUTED_WITH_PARTS' && used_materials && used_materials.length > 0) {
      console.log(`Processando ${used_materials.length} materiais para OS #${id}`);
      for (const material of used_materials) {
        if (!material.part_id || !material.quantity_used || parseInt(material.quantity_used, 10) <= 0) {
          // Considerar se um material inválido deve parar toda a transação ou ser apenas ignorado com um log.
          // Por segurança, um erro aqui fará rollback.
          throw new Error(`Dados de material inválidos para OS #${id}: part_id e quantity_used > 0 são obrigatórios. Recebido: ${JSON.stringify(material)}`);
        }

        const partDetails = await Part.findByPk(material.part_id, { attributes: ['unit_price', 'sku'], transaction });
        if (!partDetails) {
          throw new Error(`Peça com ID ${material.part_id} não encontrada no catálogo para OS #${id}.`);
        }
        
        const quantityUsed = parseInt(material.quantity_used, 10);

        await ServiceOrderMaterial.create({
          order_id: serviceOrder.order_id,
          part_id: material.part_id,
          quantity_used: quantityUsed,
          unit_price_at_usage: partDetails.unit_price || 0,
        }, { transaction });
        console.log(`Material ${partDetails.sku} (Qtd: ${quantityUsed}) registrado para OS #${id}.`);

        await adjustStockOnFinalization(material.part_id, quantityUsed, serviceOrder.technician_id, transaction);
      }
    }

    await transaction.commit();

    const finalOrderDetails = await ServiceOrder.findByPk(id, {
        include: [
            { model: Client, as: 'client', attributes: ['client_id', 'name'] },
            { model: Technician, as: 'technician', attributes: ['technician_id', 'name'] },
            { model: OrganizacaoOS, as: 'organizacao', attributes: ['id', 'nome_cliente_origem'], required: false},
            { 
              model: ServiceOrderMaterial, 
              as: 'usedMaterials', 
              required: false,
              include: [{
                  model: Part, 
                  as: 'partUsed', 
                  attributes: ['part_id', 'sku', 'description'] 
              }]
            }
        ]
    });

    res.json(finalOrderDetails);

  } catch (error) {
    await transaction.rollback();
    console.error(`Erro detalhado ao finalizar OS ${id}:`, error);
    res.status(500).json({ error: error.message || 'Erro interno ao finalizar Ordem de Serviço.' });
  }
};
