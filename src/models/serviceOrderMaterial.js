// src/models/serviceOrderMaterial.js
'use strict';
module.exports = (sequelize, DataTypes) => {
  const ServiceOrderMaterial = sequelize.define('ServiceOrderMaterial', {
    service_order_material_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      field: 'service_order_material_id' // Mapeia para a coluna snake_case no DB
    },
    order_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'service_orders', // Nome da tabela referenciada
        key: 'order_id'
      },
      field: 'order_id' // Mapeia para a coluna snake_case no DB
    },
    part_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'parts', // Nome da tabela referenciada
        key: 'part_id'
      },
      field: 'part_id' // Mapeia para a coluna snake_case no DB
    },
    quantity_used: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        min: 1 // Garante que a quantidade seja positiva
      },
      field: 'quantity_used' // Mapeia para a coluna snake_case no DB
    },
    unit_price_at_usage: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      field: 'unit_price_at_usage', // Mapeia para a coluna snake_case no DB
      comment: 'Preço unitário da peça no momento do uso na OS.'
    }
  }, {
    tableName: 'service_order_materials',
    timestamps: true, });

  ServiceOrderMaterial.associate = function(models) {
    ServiceOrderMaterial.belongsTo(models.ServiceOrder, {
      foreignKey: 'order_id', // Esta é a coluna FK em service_order_materials
      as: 'serviceOrder'
    });
    ServiceOrderMaterial.belongsTo(models.Part, {
      foreignKey: 'part_id', // Esta é a coluna FK em service_order_materials
      as: 'partUsed'
    });
  };

  return ServiceOrderMaterial;
};
