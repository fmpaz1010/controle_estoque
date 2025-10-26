// === Backend: src/models/stock.js ===
module.exports = (sequelize, DataTypes) => {
  return sequelize.define('Stock', {
    stock_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    part_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: 'parts',
        key: 'part_id'
      }
    },
    quantity: {
      type: DataTypes.BIGINT, // Usamos BIGINT para suportar grandes quantidades
      allowNull: false,
      defaultValue: 0
    },
    // NOVO CAMPO: Estado da peça neste estoque (Bom/Ruim)
    state: {
      type: DataTypes.ENUM('Bom', 'Ruim'),
      allowNull: false,
      defaultValue: 'Bom' // Por padrão, o estoque principal é de peças Boas
    }
  }, {
    tableName: 'stock',
    timestamps: false,
    // Garante unicidade por peça E estado na Matriz
    indexes: [
      { unique: true, fields: ['part_id', 'state'] }
    ]
  });
};