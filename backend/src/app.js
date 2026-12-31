// Carregar variáveis de ambiente PRIMEIRO
require('dotenv').config();
require('./config/jwt');

const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const sequelize = require('./config/database');
const defineAssociations = require('./models/associations');
const criarDadosIniciais = require('./config/dadosIniciais');

const app = express();

// Confiar no proxy do alojamento para obter o IP real dos visitantes
app.set('trust proxy', 1);

// CORS restrito às origens do frontend (configurável via CORS_ORIGINS, separadas por vírgula)
const allowedOrigins = (process.env.CORS_ORIGINS ||
    'https://byrvidal.digital,https://www.byrvidal.digital,http://localhost:5173,http://localhost:4173'
).split(',').map(origin => origin.trim());

// Middlewares básicos
app.use(helmet({
    // O site carrega vídeos, imagens e widgets externos (YouTube, Zaask); a política por omissão bloqueava-os
    contentSecurityPolicy: false,
    // O YouTube exige saber a origem da página para reproduzir vídeos incorporados
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
}));
app.use(cors({ origin: allowedOrigins }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Definir associações entre modelos
defineAssociations();

// Importar rotas
const authRoutes = require('./routes/authRoutes');
const clientesRoutes = require('./routes/clientesRoutes');
const projetosRoutes = require('./routes/projetosRoutes');
const tiposClientesRoutes = require('./routes/tiposClientesRoutes');
const tiposServicosRoutes = require('./routes/tiposServicosRoutes');
const servicosRoutes = require('./routes/servicosRoutes');
const projetosServicosRoutes = require('./routes/projetosServicosRoutes');
const tarefasRoutes = require('./routes/tarefasRoutes');
const faturasRoutes = require('./routes/faturasRoutes');
const pagamentosRoutes = require('./routes/pagamentosRoutes');
const documentosRoutes = require('./routes/documentosRoutes');
const utilizadoresRoutes = require('./routes/utilizadoresRoutes');
const estadosProjetoRoutes = require('./routes/estadosProjetoRoutes');
const contactRoutes = require('./routes/contactRoutes');
const estatisticasRoutes = require('./routes/estatisticasRoutes');

// NOVA ROTA: Rota base para /api
app.get('/api', (req, res) => {
    res.json({
        success: true,
        message: 'Portfolio API - Backend do Ricardo Vidal',
        version: '1.0.0',
        timestamp: new Date().toISOString(),
        endpoints: {
            health: '/api/health',
            auth: '/api/auth',
            clientes: '/api/clientes',
            projetos: '/api/projetos',
            'tipos-clientes': '/api/tipos-clientes',
            'tipos-servicos': '/api/tipos-servicos',
            servicos: '/api/servicos',
            'projetos-servicos': '/api/projetos-servicos',
            tarefas: '/api/tarefas',
            faturas: '/api/faturas',
            pagamentos: '/api/pagamentos',
            documentos: '/api/documentos',
            utilizadores: '/api/utilizadores',
            'estados-projeto': '/api/estados-projeto',
            contact: '/api/contact',
            estatisticas: '/api/estatisticas',
        },
        author: 'Ricardo Vidal',
        institution: 'Instituto Politécnico de Viseu - ESTGV',
        course: 'Tecnologias e Design Multimédia'
    });
});

// Usar as rotas diretamente no app
app.use('/api/auth', authRoutes);
app.use('/api/clientes', clientesRoutes);
app.use('/api/projetos', projetosRoutes);
app.use('/api/tipos-clientes', tiposClientesRoutes);
app.use('/api/tipos-servicos', tiposServicosRoutes);
app.use('/api/servicos', servicosRoutes);
app.use('/api/projetos-servicos', projetosServicosRoutes);
app.use('/api/tarefas', tarefasRoutes);
app.use('/api/faturas', faturasRoutes);
app.use('/api/pagamentos', pagamentosRoutes);
app.use('/api/documentos', documentosRoutes);
app.use('/api/utilizadores', utilizadoresRoutes);
app.use('/api/estados-projeto', estadosProjetoRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/estatisticas', estatisticasRoutes);

// Rota de teste: verifica a base de dados na hora (o site público funciona mesmo que ela falhe)
app.get('/api/health', async (req, res) => {
    const ligada = await sequelize.authenticate().then(() => true, () => false);
    res.setHeader('Cache-Control', 'no-store');
    res.status(ligada ? 200 : 503).json({
        success: ligada,
        message: ligada ? 'API está funcional' : 'API sem ligação à base de dados',
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV || 'development',
        database: sequelize.getDialect()
    });
});

// Rotas de API inexistentes respondem sempre em JSON
app.use('/api', (req, res) => {
    res.status(404).json({
        success: false,
        message: 'Rota não encontrada',
        path: req.originalUrl
    });
});

// === SITE PÚBLICO ===
// O build do frontend é servido pelo mesmo servidor, por isso site e API partilham o domínio
const FRONTEND_DIR = path.join(__dirname, '../../frontend/dist');

if (fs.existsSync(FRONTEND_DIR)) {
    // Os ficheiros de /assets têm um código único no nome, logo podem ficar em cache durante um ano
    app.use('/assets', express.static(path.join(FRONTEND_DIR, 'assets'), { maxAge: '1y', immutable: true, fallthrough: false }));
    app.use(express.static(FRONTEND_DIR, {
        setHeaders: (res, ficheiro) => {
            // O index.html nunca fica em cache, para as novas versões aparecerem logo
            res.setHeader('Cache-Control', ficheiro.endsWith('.html') ? 'no-cache' : 'public, max-age=86400');
        }
    }));

    // As páginas do React (/privacidade, /admin-login...) são todas resolvidas no index.html
    app.get('*', (req, res, next) => {
        if (path.extname(req.path)) return next(); // Ficheiro em falta: 404 em vez do index.html
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(path.join(FRONTEND_DIR, 'index.html'));
    });
}

// Middleware de erro global
app.use((error, req, res, next) => {
    if (error.status === 404) return res.status(404).send('Ficheiro não encontrado');
    console.error('Erro não tratado:', error);
    res.status(500).json({
        success: false,
        message: 'Erro interno do servidor',
        error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
});

// Middleware para rotas não encontradas
app.use('*', (req, res) => {
    res.status(404).json({
        success: false,
        message: 'Rota não encontrada',
        path: req.originalUrl
    });
});


const PORT = process.env.PORT || 3000;

// Ligar à base de dados, voltando a tentar se falhar
async function ligarBaseDados() {
    try {
        await sequelize.authenticate();
        await sequelize.sync({
            force: false, // NUNCA usar true em produção!
            alter: process.env.NODE_ENV === 'development' // Apenas em desenvolvimento
        });
        await criarDadosIniciais();
        console.log(`Base de dados pronta (${sequelize.getDialect()})`);
    } catch (error) {
        console.error('Sem ligação à base de dados, nova tentativa em 30 segundos:', error.message);
        setTimeout(ligarBaseDados, 30000);
    }
}

// O servidor arranca primeiro: uma falha na base de dados não deita o site abaixo
app.listen(PORT, () => {
    console.log(`Servidor a correr na porta ${PORT}`);
    ligarBaseDados();
});

// Tratar encerramento gracioso
process.on('SIGINT', async () => {
    console.log('\n Encerrando servidor...');
    await sequelize.close();
    console.log(' Conexão à base de dados fechada.');
    process.exit(0);
});

process.on('SIGTERM', async () => {
    console.log('\n Encerrando servidor...');
    await sequelize.close();
    console.log(' Conexão à base de dados fechada.');
    process.exit(0);
});

module.exports = app;