// === Backend: src/models/client.js (CORRIGIDO) ===
const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Client = sequelize.define('Client', {
    client_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false
    },
    email: {
      type: DataTypes.STRING,
      allowNull: true,
      validate: { isEmail: true }
    },
    cnpj: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    address: {
      type: DataTypes.STRING,
      allowNull: true
    },
    uf: {
      type: DataTypes.STRING(2),
      allowNull: true
    },
    city: {
      type: DataTypes.STRING,
      allowNull: true
    },
    phone: {
      type: DataTypes.STRING,
      allowNull: true
    },
    active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true
    }
  }, {
    tableName: 'clients',
    timestamps: false
  });

  Client.associate = (models) => {
    if (models.ServiceOrder) {
      Client.hasMany(models.ServiceOrder, {
        foreignKey: 'client_id', as: 'serviceOrders' });
    } else {
      console.warn("Modelo ServiceOrder não encontrado ao definir associação em Client.");
    }

    if (models.StockMovement) {
      Client.hasMany(models.StockMovement, {
        foreignKey: 'client_id',
        as: 'stockMovements'
      });
    } else {
        console.warn("Modelo StockMovement não encontrado ao definir associação em Client.");
    }

    if (models.OrganizacaoOS) {
        Client.hasMany(models.OrganizacaoOS, {
            foreignKey: 'main_client_id', // <<< CORREÇÃO: Especificar a chave estrangeira
            as: 'organizacaoOrigem'
        });
    } else {
        console.warn("Modelo OrganizacaoOS não encontrado ao definir associação em Client.");
    }
   };
  return Client;
};