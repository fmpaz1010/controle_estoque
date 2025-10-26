// src/models/serviceType.js

module.exports = (sequelize, DataTypes) => { // DataTypes é passado aqui
  return sequelize.define('ServiceType', {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      allowNull: false,
    },
    type: {
      type: DataTypes.STRING,
      allowNull: false,
      comment: 'Tipo principal do serviço (ex: Instalação, Manutenção)',
    },
    subtype: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: '(Nenhum)',
      comment: 'Subtipo ou detalhamento do serviço',
    },
    service_value: {
      type: DataTypes.DECIMAL(10, 2), 
      allowNull: true, 
      defaultValue: null,
      comment: 'Valor padrão para este tipo de serviço'
    }
  }, {
    tableName: 'service_types',
    timestamps: true, 
    indexes: [
      {
        unique: true,
        fields: ['type', 'subtype'],
        name: 'service_types_type_subtype_unique'
      }
    ],
    comment: 'Tabela para armazenar os tipos e subtipos de serviço disponíveis'
  });
};