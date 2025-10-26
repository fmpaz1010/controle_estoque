// src/config/database.js
require('dotenv').config();
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';  // <<< linha nova

const { Sequelize } = require('sequelize');

let sequelize;
if (process.env.DATABASE_URL) {
  sequelize = new Sequelize(process.env.DATABASE_URL, {
    dialect: 'postgres',
    timezone: 'America/Sao_Paulo',
    dialectOptions: {
      ssl: {
        require: true,
        // aceita certificado auto-assinado
        rejectUnauthorized: false
      }
    },
    //logging: console.log,   dialectOptions: { connectTimeout: 10000 } 
  });
} else {
  // sua conexão local, se ainda usar
  sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASS,
    {
      host: process.env.DB_HOST || 'localhost',
      dialect: 'postgres',
      logging: false
    }
  );
}


module.exports = sequelize;
