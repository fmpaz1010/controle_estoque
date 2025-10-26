// src/models/stockMovement.js
'use strict';
const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const StockMovement = sequelize.define('StockMovement', {
    movement_id:     { type: DataTypes.INTEGER,   primaryKey: true, autoIncrement: true },
    part_id:         { type: DataTypes.INTEGER,   allowNull: false /*, references: { model: 'parts',   key: 'part_id' } // Definido em associate */ },
    client_id:       {
        type: DataTypes.INTEGER,
        allowNull: true, // Pode ser nulo para movimentos internos que não envolvem cliente diretamente
        // references: { model: 'clients', key: 'client_id' } // Definido em associate
    },
    quantity:        { type: DataTypes.INTEGER,   allowNull: false },
    value:           { type: DataTypes.DECIMAL(10,2), allowNull: true },
    origin:          { type: DataTypes.STRING,    allowNull: false, defaultValue: 'Matriz' },
    destination:     { type: DataTypes.STRING,    allowNull: false, defaultValue: 'Matriz' },
    state:           { type: DataTypes.ENUM('Bom','Ruim'), allowNull: true },
    type:            { type: DataTypes.ENUM('ENTRY','EXIT','TRANSFER','DEVOLUCAO_RUIM', 'QUARANTINE'), allowNull: false },
    timestamp:       { type: DataTypes.DATE,      defaultValue: DataTypes.NOW }
  }, {
    tableName: 'stock_movements',
    timestamps: false // Se você não tem colunas createdAt/updatedAt nesta tabela
    // timestamps: true, // Se você tiver e quiser que o Sequelize as gerencie
    // underscored: true, // Se seus nomes de coluna usam underscore
  });

  StockMovement.associate = function(models) {
    // Um movimento de estoque pertence a uma Peça (Part)
    StockMovement.belongsTo(models.Part, {
      foreignKey: 'part_id',
      as: 'Part' // Alias para o include
    });

    // Um movimento de estoque pode pertencer a um Cliente (Client)
    StockMovement.belongsTo(models.Client, {
      foreignKey: 'client_id',
      allowNull: true, // Confirma que a FK pode ser nula
      as: 'Client' // Alias para o include
    });

   };

  return StockMovement;
};