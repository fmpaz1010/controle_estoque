// src/models/part.js
// ... (definição do seu modelo Part) ...

module.exports = (sequelize, DataTypes) => {
  const Part = sequelize.define('Part', {
    part_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      field: 'part_id'
    },
    sku: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      field: 'sku'
    },
    description: {
      type: DataTypes.STRING,
      allowNull: true, // Pode ser nulo se SKU for suficiente
      field: 'description'
    },
    unit_price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true, // Pode ser nulo se o preço for gerenciado apenas em entradas
      field: 'unit_price'
    },
    category: {
      type: DataTypes.STRING,
      allowNull: true,
      field: 'category'
    }
    // Não adicione lastEntryDate aqui, pois é um campo calculado na rota
  }, {
    tableName: 'parts',
    timestamps: false // Ou true se você tiver createdAt/updatedAt para peças
  });

  Part.associate = (models) => {
    // Associação existente com StockMovement
    if (models.StockMovement) {
      Part.hasMany(models.StockMovement, {
        foreignKey: 'part_id',
        as: 'stockMovements'
      });
    }
    // Associação existente com Stock
    if (models.Stock) {
        Part.hasMany(models.Stock, { // Ou OneToOne/OneToMany dependendo da sua lógica de Stock
            foreignKey: 'part_id',
            as: 'stockEntries'
        });
    }
    // Associação existente com TechnicianStock
    if (models.TechnicianStock) {
        Part.hasMany(models.TechnicianStock, {
            foreignKey: 'part_id',
            as: 'technicianStocks'
        });
    }
    // Associação existente com QuarantinedPart
     if (models.QuarantinedPart) {
        Part.hasMany(models.QuarantinedPart, { // Ou OneToOne se uma peça só pode estar em quarentena uma vez por técnico
            foreignKey: 'part_id',
            as: 'quarantinedInstances'
        });
    }

    // >>> NOVA ASSOCIAÇÃO <<<
    if (models.ServiceOrderMaterial) {
      Part.hasMany(models.ServiceOrderMaterial, {
        foreignKey: 'part_id',
        as: 'usageInServiceOrders'
      });
    }
  };

  return Part;
};
