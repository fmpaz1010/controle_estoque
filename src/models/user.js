// src/models/user.js
'use strict';
const bcrypt = require('bcryptjs'); // Para hashear senhas

module.exports = (sequelize, DataTypes) => {
  const User = sequelize.define('User', {
    user_id: { // Renomeado para user_id para consistência com outros modelos
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
      field: 'user_id'
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      field: 'name'
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true, // Email deve ser único
      validate: {
        isEmail: true,
      },
      field: 'email'
    },
    password_hash: { // Armazenará a senha hasheada
      type: DataTypes.STRING,
      allowNull: false,
      field: 'password_hash'
    },
    // Você pode adicionar outros campos como 'role' (função/perfil), 'active', etc.
    // role: {
    //   type: DataTypes.STRING,
    //   allowNull: false,
    //   defaultValue: 'user' // ex: 'user', 'admin'
    // },
    active: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
      field: 'active'
    }
  }, {
    tableName: 'users', // Nome da tabela no banco
    timestamps: true, // Para ter createdAt e updatedAt
    // underscored: true, // Se quiser nomes de coluna com underscore (ex: user_id)
    hooks: {
      // Hook para hashear a senha antes de salvar (na criação ou atualização)
      beforeSave: async (user) => {
        if (user.changed('password_hash') && user.password_hash) { // Só hasheia se a senha foi modificada
          const salt = await bcrypt.genSalt(10);
          user.password_hash = await bcrypt.hash(user.password_hash, salt);
        }
      }
    }
  });

   return User;
};