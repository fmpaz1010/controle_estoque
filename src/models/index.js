// src/models/index.js
'use strict';
const fs = require('fs');
const path = require('path');
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const basename = path.basename(__filename);
const db = {};

console.log('[Models Index] Iniciando carregamento de modelos...');

fs
  .readdirSync(__dirname)
  .filter(file =>
    file.indexOf('.') !== 0 &&
    file !== basename &&
    file.slice(-3) === '.js' &&
    !file.endsWith('.test.js')
  )
  .forEach(file => {
    try {
      const modelDefiner = require(path.join(__dirname, file));
      if (typeof modelDefiner === 'function') {
        const model = modelDefiner(sequelize, DataTypes);
        db[model.name] = model;
        console.log(`[Models Index] Modelo ${model.name} (${file}) carregado com sucesso.`);
      } else {
        console.warn(`[Models Index] Arquivo ${file} não exporta uma função, pulando.`);
      }
    } catch (err) {
      console.error(`[Models Index] ERRO FATAL ao carregar modelo ${file}:`, err);
      process.exit(1); 
    }
  });

// Verificação de modelos essenciais (ADICIONE 'OrganizacaoOS' SE FOR ESSENCIAL)
const essentialModels = ['Client','Part','QuarantinedPart','ServiceOrder','ServiceType','Stock','StockMovement','Technician','TechnicianStock', 'DocumentationCatalog', 'TechnicianDocumentation', 'User', 'OrganizacaoOS','ServiceOrderMaterial']; // Adicionado OrganizacaoOS
essentialModels.forEach(name => {
  if (!db[name]) {
    console.error(`[Models Index] ALERTA CRÍTICO: Modelo essencial '${name}' não foi encontrado no objeto db. Verifique o arquivo do modelo e a exportação.`);
  }
});

// Define associações
Object.keys(db).forEach(modelName => {
  if (db[modelName] && typeof db[modelName].associate === 'function') { 
    console.log(`[Models Index] Definindo associações para: ${modelName}`);
    try {
      db[modelName].associate(db);
    } catch (assocError) {
      console.error(`[Models Index] ERRO FATAL ao definir associações para ${modelName}:`, assocError);
      process.exit(1); 
    }
  }
});

db.sequelize = sequelize;
db.Sequelize = require('sequelize'); // Expor a classe Sequelize também

module.exports = db;
