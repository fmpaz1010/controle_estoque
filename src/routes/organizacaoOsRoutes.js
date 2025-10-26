// src/routes/organizacaoOsRoutes.js
const express = require('express');
const router = express.Router();
const { OrganizacaoOS, Client, sequelize } = require('../models'); 
// POST /api/organizacao-os/ensure-organizacao
router.post('/ensure-organizacao', async (req, res, next) => {
    const { nome_organizacao_csv, client_id_principal } = req.body; // client_id_principal é opcional aqui

    if (!nome_organizacao_csv || typeof nome_organizacao_csv !== 'string' || nome_organizacao_csv.trim() === '') {
        return res.status(400).json({ error: 'O nome da organização (nome_organizacao_csv) é obrigatório.' });
    }

    const transaction = await sequelize.transaction();
    try {
        // Passo 1: Encontra ou cria a Organização na tabela organizacao_os
        let [organizacaoOs, orgOsCreated] = await OrganizacaoOS.findOrCreate({
            where: { nome_cliente_origem: nome_organizacao_csv.trim() },
            defaults: { nome_cliente_origem: nome_organizacao_csv.trim() },
            transaction
        });

        let message = orgOsCreated ? 'Nova Organização OS criada.' : 'Organização OS encontrada.';

        // Passo 2 (Opcional): Vincular esta OrganizacaoOS ao Cliente Principal selecionado no dropdown.
        // Se você sempre quer que esta OrganizacaoOS seja (re)vinculada ao Cliente Principal da importação atual:
        if (client_id_principal) {
            const clientePrincipalIdNum = parseInt(client_id_principal);
            if (!isNaN(clientePrincipalIdNum)) {
                if (organizacaoOs.main_client_id !== clientePrincipalIdNum) {
                    // Verifica se o Client principal existe antes de tentar vincular
                    const clientExists = await Client.findByPk(clientePrincipalIdNum, { transaction });
                    if (clientExists) {
                        organizacaoOs.main_client_id = clientePrincipalIdNum;
                        await organizacaoOs.save({ transaction });
                        message += ` Vinculada/Atualizada com Cliente Principal ID: ${clientePrincipalIdNum}.`;
                        console.log(`OrganizacaoOS ID ${organizacaoOs.id} (${organizacaoOs.nome_cliente_origem}) vinculada ao Client ID ${clientePrincipalIdNum}`);
                    } else {
                        message += ` Cliente Principal ID: ${clientePrincipalIdNum} não encontrado, vínculo não realizado.`;
                        console.warn(`Tentativa de vincular OrganizacaoOS ID ${organizacaoOs.id} ao Client ID ${clientePrincipalIdNum}, mas o cliente não foi encontrado.`);
                    }
                } else {
                    message += ` Já estava vinculada ao Cliente Principal ID: ${clientePrincipalIdNum}.`;
                }
            } else {
                 message += ` client_id_principal fornecido ('${client_id_principal}') é inválido, nenhum vínculo realizado.`;
                 console.warn(`client_id_principal inválido ('${client_id_principal}') recebido para OrganizacaoOS '${nome_organizacao_csv}'.`);
            }
        } else if (orgOsCreated && !organizacaoOs.main_client_id) {
            message += ' Não vinculada a um Cliente Principal nesta operação (client_id_principal não fornecido).';
        }


        await transaction.commit();
        res.status(200).json({
            organizacao_os_id: organizacaoOs.id, // ID da tabela organizacao_os
            nome_cliente_origem: organizacaoOs.nome_cliente_origem,
            main_client_id_atual: organizacaoOs.main_client_id, // O main_client_id atual dela (pode ter sido definido agora ou antes)
            created: orgOsCreated,
            message: message
        });

    } catch (error) {
        await transaction.rollback();
        console.error('Erro em /api/organizacao-os/ensure-organizacao:', error);
        if (error.name === 'SequelizeValidationError' || error.name === 'SequelizeUniqueConstraintError') {
            return res.status(400).json({ error: error.errors.map(e => e.message).join(', ') });
        }
        next(error);
    }
});

module.exports = router;