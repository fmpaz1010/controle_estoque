'use strict';
module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.createTable('ServiceOrderFinalizations', {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },
      serviceOrderId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: {
          model: 'ServiceOrders',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      servicoRealizado: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
      },
      trocaPecas: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
      },
      motivoNaoAtendimento: {
        type: Sequelize.STRING,
        allowNull: true,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
      },
    });
  },
  down: async (queryInterface) => {
    await queryInterface.dropTable('ServiceOrderFinalizations');
  },
};