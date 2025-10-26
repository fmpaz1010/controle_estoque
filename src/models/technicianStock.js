// src/models/technicianStock.js
'use strict';
const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const TechnicianStock = sequelize.define('TechnicianStock', {
    tech_stock_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    technician_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      // references: { model: 'technicians', key: 'technician_id' } // Definido em associate
    },
    part_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      // references: { model: 'parts', key: 'part_id' } // Definido em associate
    },
    quantity: {
      type: DataTypes.BIGINT,
      allowNull: false,
      defaultValue: 0
    }
  }, {
    tableName: 'technician_stock',
    timestamps: false,
    indexes: [
      { unique: true, fields: ['technician_id', 'part_id'] }
    ]
  });

  TechnicianStock.associate = function(models) {
    // O estoque de um técnico pertence a um Técnico (Technician)
    TechnicianStock.belongsTo(models.Technician, {
      foreignKey: 'technician_id',
      as: 'Technician' // Alias para o include
    });

    // O estoque de um técnico (que é de uma peça específica) pertence a uma Peça (Part)
    TechnicianStock.belongsTo(models.Part, {
      foreignKey: 'part_id',
      as: 'Part' // Alias para o include
    });
  };

  return TechnicianStock;
};
