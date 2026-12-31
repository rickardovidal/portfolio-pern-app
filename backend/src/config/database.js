// Carregar variáveis de ambiente PRIMEIRO
require('dotenv').config();
const Sequelize = require('sequelize');

// Pool de ligações comum a todos os ambientes
const pool = {
    max: 5,          // Máximo de 5 ligações simultâneas
    min: 0,          // Sem ligações abertas quando não há tráfego
    acquire: 30000,  // Tempo máximo para obter ligação (30 segundos)
    idle: 10000      // Tempo que uma ligação pode ficar inativa (10 segundos)
};

// Opções próprias de cada motor de base de dados
const opcoesPorMotor = (motor, remoto) => {
    if (motor === 'mysql') {
        return {
            dialect: 'mysql',
            // utf8mb4 guarda acentos e emojis corretamente
            define: { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' },
            dialectOptions: { charset: 'utf8mb4' }
        };
    }
    return {
        dialect: 'postgres',
        // SSL só é necessário em servidores PostgreSQL remotos (ex.: Render)
        dialectOptions: remoto ? { ssl: { require: true, rejectUnauthorized: false } } : {}
    };
};

// Em Node.js, "localhost" pode resolver para IPv6 (::1) e o MySQL da Hostinger recusa a ligação
const normalizarHost = (host) => (host === 'localhost' ? '127.0.0.1' : host);

let sequelize;

if (process.env.DATABASE_URL) {
    // PRODUÇÃO: o motor é detetado pelo início do endereço (mysql:// ou postgres://)
    const url = new URL(process.env.DATABASE_URL);
    const motor = /^(mysql|mariadb):$/.test(url.protocol) ? 'mysql' : 'postgres';
    const host = normalizarHost(url.hostname);

    sequelize = new Sequelize(
        decodeURIComponent(url.pathname.replace(/^\//, '')),
        decodeURIComponent(url.username),
        decodeURIComponent(url.password),
        {
            host,
            port: url.port || (motor === 'mysql' ? 3306 : 5432),
            logging: false,
            pool,
            ...opcoesPorMotor(motor, host !== '127.0.0.1')
        }
    );
} else {
    // ALTERNATIVA: parâmetros separados (desenvolvimento local ou variáveis DB_*)
    const motor = process.env.DB_DIALECT === 'mysql' ? 'mysql' : 'postgres';

    sequelize = new Sequelize(
        process.env.DB_NAME || 'portfolio',
        process.env.DB_USER || 'postgres',
        process.env.DB_PASSWORD || process.env.DB_PASS || '12345',
        {
            host: normalizarHost(process.env.DB_HOST || 'localhost'),
            port: process.env.DB_PORT || (motor === 'mysql' ? 3306 : 5432),
            logging: false,
            pool,
            ...opcoesPorMotor(motor, false)
        }
    );
}

module.exports = sequelize;
