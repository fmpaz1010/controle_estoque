// src/models/organizacaoOs.js
'use strict';
module.exports = (sequelize, DataTypes) => {
  const OrganizacaoOS = sequelize.define('OrganizacaoOS', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false,
    },
    // Coluna para armazenar o nome do cliente como veio do CSV/origem.
    // Este será o campo 'cliente' que você mencionou.
    nome_cliente_origem: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true, // Garante que cada nome de cliente de origem seja único nesta tabela.
      comment: 'Nome do cliente conforme fornecido na origem (ex: CSV).'
    },
    // Chave estrangeira para a tabela principal de clientes (clients.client_id).
    // Este será o campo 'id_cliente' que você mencionou.
    main_client_id: {
      type: DataTypes.INTEGER,
      allowNull: true, // Pode ser nulo inicialmente se o cliente principal ainda não foi criado/vinculado.
      references: {
        model: 'clients', // Nome da tabela 'clients'
        key: 'client_id',
      },
      comment: 'ID do cliente correspondente na tabela principal de clientes (clients.client_id).'
    }
    // Timestamps createdAt e updatedAt serão adicionados automaticamente pelo Sequelize
  }, {
    tableName: 'organizacao_os',
    timestamps: true, // Adiciona createdAt e updatedAt
    underscored: true, // Para nomes de coluna como 'nome_cliente_origem' e 'main_client_id'
    comment: 'Tabela para registrar nomes de clientes de origem (ex: CSV) e vinculá-los a clientes principais.'
  });

  OrganizacaoOS.associate = function(models) {
    // Uma OrganizacaoOS pertence a um Cliente principal (da tabela 'clients')
    OrganizacaoOS.belongsTo(models.Client, {
      foreignKey: 'main_client_id', // Chave estrangeira em OrganizacaoOS
      as: 'clientePrincipal',     // Alias para quando você fizer includes
      targetKey: 'client_id'
    });
  };

  return OrganizacaoOS;
};
