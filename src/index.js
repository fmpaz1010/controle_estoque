// src/index.js (ou seu arquivo principal do servidor)
const express = require('express');
const cors = require('cors');
require('dotenv').config(); // Para carregar variáveis de ambiente do .env

const { sequelize } = require('./models'); // Sua instância sequelize
const authRoutes = require('./routes/auth'); // Importa as novas rotas de autenticação
const partsRoutes = require('./routes/parts');
const clientsRoutes = require('./routes/clients');
const stockRoutes = require('./routes/stock');
const serviceOrdersRoutes = require('./routes/serviceOrders');
const techniciansRoutes = require('./routes/technicians');
const serviceTypesRoutes = require('./routes/serviceTypes');
const documentationCatalogRoutes = require('./routes/documentationCatalog'); // Assumindo que este é o nome do arquivo da rota
const technicianDocumentationRoutes = require('./routes/technicianDocumentationRoutes');
const indicatorsRoutes = require('./routes/indicators');
const organizacaoOsRoutes = require('./routes/organizacaoOsRoutes');
const reportsRoutes = require('./routes/reportsRoutes'); 


const app = express();

app.use(cors());
app.use(express.json()); // Para parsear JSON no corpo das requisições

// Usar as rotas
app.use('/api/auth', authRoutes); // Rotas de autenticação em /api/auth
app.use('/api/parts', partsRoutes);
app.use('/api/clients', clientsRoutes);
// ... use suas outras rotas ...
app.use('/api/stock', stockRoutes);
app.use('/api/serviceorders', serviceOrdersRoutes);
app.use('/api/technicians', techniciansRoutes);
app.use('/api/servicetypes', serviceTypesRoutes);
app.use('/api/documentation-catalog', documentationCatalogRoutes);
app.use('/api/technician-documentations', technicianDocumentationRoutes);
app.use('/api/indicators', indicatorsRoutes);
app.use('/api/organizacao-os', organizacaoOsRoutes);
app.use('/api/reports', reportsRoutes); 

// Middleware de tratamento de erro (exemplo básico)
app.use((err, req, res, next) => {
    console.error("Erro não tratado:", err.stack || err);
    // Verifica se o erro é uma instância de erro do Sequelize
    if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeUniqueConstraintError') {
        return res.status(400).json({ error: err.errors.map(e => e.message).join(', ') });
    }
    // Erros de autenticação podem ser tratados especificamente se você lançá-los com status
    if (err.status) {
        return res.status(err.status).json({ error: err.message });
    }
    // Fallback para erro genérico do servidor
    res.status(500).json({ error: 'Ocorreu um erro no servidor.' });
});


const PORT = process.env.PORT || 3001; // Porta para o backend

// Sincronizar com o banco e iniciar o servidor
sequelize.sync() // Cuidado com { force: true } em produção
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Servidor backend rodando na porta ${PORT}`);
      console.log(`Banco de dados conectado e sincronizado.`);
    });
  })
  .catch(err => {
    console.error('Erro ao conectar ou sincronizar com o banco de dados:', err);
  });