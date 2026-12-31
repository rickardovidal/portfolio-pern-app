// Garante que existe sempre um JWT_SECRET para assinar as sessões da área de gestão.
// Se a variável não estiver definida, deriva-o do endereço da base de dados (que já é secreto e tem
// uma password forte). Assim é igual em todos os processos e mantém-se entre reinícios.
const crypto = require('crypto');

if (!process.env.JWT_SECRET && process.env.DATABASE_URL) {
    process.env.JWT_SECRET = crypto
        .createHmac('sha256', process.env.DATABASE_URL)
        .update('portfolio-jwt')
        .digest('hex');
}
