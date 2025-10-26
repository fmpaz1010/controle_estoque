// server/src/models/technicianDocumentation.js
'use strict';

module.exports = (sequelize, DataTypes) => {
  const TechnicianDocumentation = sequelize.define('TechnicianDocumentation', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    technician_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: 'technician_id'
    },
    documentation_catalog_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: 'documentation_catalog_id'
    },
    // Datas de ativação e validade
    activation_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      field: 'activation_date'
    },
    expiry_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      field: 'expiry_date'
    },
    // Valor (custo) do documento
    cost: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
      field: 'cost'
    },
    // Tipo de documento
    type: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: '',
      field: 'type'
    }
  }, {
    tableName: 'technician_documentations',
    underscored: true,
    timestamps: true
  });

  TechnicianDocumentation.associate = models => {
    TechnicianDocumentation.belongsTo(models.Technician, {
      foreignKey: 'technician_id',
      as: 'Technician'
    });
    TechnicianDocumentation.belongsTo(models.DocumentationCatalog, {
      foreignKey: 'documentation_catalog_id',
      as: 'DocumentationCatalog'
    });
  };

  return TechnicianDocumentation;
};
