// src/models/quarantinedPart.js
'use strict';
module.exports = (sequelize, DataTypes) => {
  const QuarantinedPart = sequelize.define('QuarantinedPart', {
    quarantine_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      field: 'quarantine_id' // Mapeia para a coluna quarantine_id no BD
    },
    technician_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: 'technician_id', // Mapeia para a coluna technician_id no BD
      references: {
        model: 'technicians',
        key: 'technician_id'
      }
    },
    part_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: 'part_id', // Mapeia para a coluna part_id no BD
      references: {
        model: 'parts',
        key: 'part_id'
      }
    },
    client_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      field: 'client_id', // Mapeia para a coluna client_id no BD
      references: {
        model: 'clients',
        key: 'client_id'
      }
    },
    quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1
    },
    status: {
      type: DataTypes.STRING,
      allowNull: true,
      defaultValue: 'Aguardando Devolução'
    },
    reason: {
      type: DataTypes.TEXT,
      allowNull: true
    }
    // Os atributos createdAt e updatedAt não são definidos aqui.
    // O Sequelize irá criá-los internamente com base nas opções abaixo.
  }, {
    tableName: 'quarantined_parts',
    timestamps: true,      // Habilita os timestamps (Sequelize espera atributos createdAt e updatedAt no modelo)
    createdAt: 'createdAt',  // Diz ao Sequelize: "O atributo 'createdAt' do modelo corresponde à coluna 'createdAt' no BD"
    updatedAt: 'updatedAt',  // Diz ao Sequelize: "O atributo 'updatedAt' do modelo corresponde à coluna 'updatedAt' no BD"
    // underscored: false, // Com createdAt e updatedAt explicitamente definidos acima,
                           // a opção underscored para estes campos específicos de timestamp torna-se menos crítica.
                           // Se as suas outras colunas (como chaves estrangeiras) são snake_case no BD
                           // e você quer que o Sequelize as gere automaticamente como snake_case,
                           // então mantenha underscored: true. Caso contrário, false.
                           // Para este problema, o mais importante é o mapeamento explícito acima.
                           // Vamos definir como false para ser consistente com os nomes das colunas de timestamp no BD.
    underscored: false,
  });

  QuarantinedPart.associate = function(models) {
    QuarantinedPart.belongsTo(models.Technician, {
      foreignKey: 'technician_id', // Se esta coluna for 'technician_id' no BD, está correto.
      as: 'Technician'
    });
    QuarantinedPart.belongsTo(models.Part, {
      foreignKey: 'part_id', // Se esta coluna for 'part_id' no BD, está correto.
      as: 'Part'
    });
    QuarantinedPart.belongsTo(models.Client, {
      foreignKey: 'client_id', // Se esta coluna for 'client_id' no BD, está correto.
      as: 'Client',
      allowNull: true
    });
  };

  return QuarantinedPart;
};