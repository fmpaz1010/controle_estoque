'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Adiciona a coluna created_at
    await queryInterface.addColumn('quarantined_parts', 'created_at', {
      type: Sequelize.DATE,
      allowNull: false,
      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'), // Define um valor padrão se desejar
    });
    // Adiciona a coluna updated_at
    await queryInterface.addColumn('quarantined_parts', 'updated_at', {
      type: Sequelize.DATE,
      allowNull: false,
      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'), // Define um valor padrão se desejar
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeColumn('quarantined_parts', 'created_at');
    await queryInterface.removeColumn('quarantined_parts', 'updated_at');
  }
};
