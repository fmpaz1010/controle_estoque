// src/models/serviceOrder.js
'use strict';

module.exports = (sequelize, DataTypes) => {
  const ServiceOrder = sequelize.define('ServiceOrder', {
    order_id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      field: 'order_id'
    },
    protocol: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
      field: 'protocol'
    },
    client_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: 'client_id',
      references: { model: 'clients', key: 'client_id' }
    },
    technician_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      field: 'technician_id',
      references: { model: 'technicians', key: 'technician_id' }
    },
    organizacao_os_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      field: 'organizacao_os_id',
      references: { model: 'organizacao_os', key: 'id' }
    },
    city: { type: DataTypes.STRING, allowNull: false, field: 'city' },
    uf: { type: DataTypes.STRING(2), allowNull: false, field: 'uf' },
    service_type: { type: DataTypes.STRING, allowNull: false, field: 'service_type' },
    ticket: { type: DataTypes.STRING, allowNull: true, field: 'ticket' },
    placa: { type: DataTypes.STRING, allowNull: true, field: 'placa' },
    responsible_name: { type: DataTypes.STRING, allowNull: true, field: 'responsible_name' },
    responsible_phone: { type: DataTypes.STRING, allowNull: true, field: 'responsible_phone' },
    description: { type: DataTypes.TEXT, allowNull: false, field: 'description' },
    status: { type: DataTypes.STRING, allowNull: false, defaultValue: 'Aberta', field: 'status' },
    open_date: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW, field: 'open_date' },
    close_date: { type: DataTypes.DATE, allowNull: true, field: 'close_date' },
    km: { type: DataTypes.DECIMAL(10,2), allowNull: true, field: 'km' },
    ofs_creation_date: { type: DataTypes.DATEONLY, allowNull: true, field: 'ofs_creation_date' },
    scheduled_date: { type: DataTypes.DATEONLY, allowNull: true, field: 'scheduled_date' },
    address: { type: DataTypes.STRING, allowNull: true, field: 'address' },
    whatsapp_message_count: {
      type: DataTypes.INTEGER, allowNull: false, defaultValue: 0,
      field: 'whatsapp_message_count',
      comment: 'Contador de mensagens do WhatsApp enviadas para esta OS.'
    },
    is_scheduled_confirmed: {
      type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false,
      field: 'is_scheduled_confirmed',
      comment: 'Indica se o agendamento da OS foi confirmado pelo cliente.'
    },
    // NOVAS COLUNAS PARA FINALIZAÇÃO
    execution_status: {
      type: DataTypes.STRING(50), // Ajuste o tamanho conforme os códigos de status que usará
      allowNull: true, // Pode ser nulo até a OS ser finalizada
      field: 'execution_status',
      comment: 'Status detalhado da execução da OS (ex: EXECUTED_SUCCESS, NOT_EXECUTED_VEHICLE_ABSENT)'
    },
    finalization_remarks: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: 'finalization_remarks',
      comment: 'Observações ou motivos detalhados da finalização da OS pelo técnico.'
    }
  }, {
    tableName: 'service_orders',
    timestamps: true // createdAt e updatedAt gerenciados pelo Sequelize
  });

  ServiceOrder.associate = models => {
    ServiceOrder.belongsTo(models.Client, { as: 'client', foreignKey: 'client_id' });
    ServiceOrder.belongsTo(models.Technician, { as: 'technician', foreignKey: 'technician_id' });
    ServiceOrder.belongsTo(models.OrganizacaoOS, { as: 'organizacao', foreignKey: 'organizacao_os_id' });

    // Nova associação com ServiceOrderMaterial
    ServiceOrder.hasMany(models.ServiceOrderMaterial, {
      foreignKey: 'order_id',
      as: 'usedMaterials'
    });
  };

  return ServiceOrder;
};
