// src/models/technician.js
'use strict';

module.exports = (sequelize, DataTypes) => {
  const Technician = sequelize.define('Technician', {
    technician_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      field: 'technician_id'
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      field: 'name'
    },
    email: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: { isEmail: true },
      field: 'email'
    },
    phone: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'phone'
    },
    address: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'address'
    },
    city: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'city'
    },
    uf: {
      type: DataTypes.STRING(2),
      allowNull: true,
      field: 'uf'
    },
    active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: 'active'
    }
  }, {
    tableName: 'technicians',
    timestamps: false,
    underscored: true
  });

  Technician.associate = models => {
    Technician.hasMany(models.ServiceOrder, { foreignKey: 'technician_id', as: 'serviceOrders' });
    Technician.hasMany(models.TechnicianStock, { foreignKey: 'technician_id', as: 'stock' });
    // Remove any association to TechnicianDocumentation
  };

  return Technician;
};