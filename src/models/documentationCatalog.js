// models/documentationCatalog.js
const { v4: uuidv4 } = require('uuid');

module.exports = (sequelize, DataTypes) => {
  const DocumentationCatalog = sequelize.define('DocumentationCatalog', {
    catalog_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      field: 'catalog_id'
    },
    item_key: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      defaultValue: () => uuidv4(),
      field: 'item_key'
    },
    description: {
      type: DataTypes.STRING,
      allowNull: false,
      field: 'description'
    },
    // 'type' é coluna reservada, mas aqui tudo bem
    type: {
      type: DataTypes.ENUM('Treinamento','Exame médico','Riscos','Documentação'),
      allowNull: false,
      field: 'type'
    }
  }, {
    tableName: 'documentation_catalog',
    timestamps: false,
    underscored: true
  });

  return DocumentationCatalog;
};
