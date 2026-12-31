// Preenche uma base de dados nova com o mínimo para a área de gestão funcionar.
// Cada tabela só é preenchida se estiver vazia, por isso nunca altera dados existentes.
const Estados_Projeto = require('../models/Estados_Projeto');
const Tipos_Clientes = require('../models/Tipos_Clientes');
const Tipos_Servicos = require('../models/tipos_servicos');
const Utilizador = require('../models/Utilizador');

async function preencherSeVazia(Modelo, registos) {
    if (await Modelo.count() === 0) await Modelo.bulkCreate(registos);
}

async function criarDadosIniciais() {
    // O código procura os estados "Pendente" e "Desativado" pelo nome: não os renomear
    await preencherSeVazia(Estados_Projeto, ['Iniciado', 'Pendente', 'Em Andamento', 'Concluído', 'Desativado']
        .map((designacaoEstado_Projeto) => ({ designacaoEstado_Projeto })));

    await preencherSeVazia(Tipos_Clientes, ['Particular', 'Empresa']
        .map((designacaoTipo_cliente) => ({ designacaoTipo_cliente })));

    await preencherSeVazia(Tipos_Servicos, [
        { designacao: 'Desenvolvimento Web', descricao: 'Serviços de desenvolvimento de websites e aplicações web' },
        { designacao: 'Design Gráfico', descricao: 'Serviços de design gráfico e multimédia' }
    ]);

    // Primeiro administrador: a password vem da variável ADMIN_PASSWORD e é guardada encriptada
    if (await Utilizador.count() === 0) {
        const password = process.env.ADMIN_PASSWORD;
        if (!password || password.length < 10) {
            console.warn('Sem administrador: definir ADMIN_PASSWORD (mínimo 10 caracteres) e reiniciar.');
            return;
        }
        const username = process.env.ADMIN_USERNAME || 'admin';
        await Utilizador.create({
            username,
            email: process.env.ADMIN_EMAIL || 'admin@example.com',
            password
        });
        console.log(`Administrador "${username}" criado.`);
    }
}

module.exports = criarDadosIniciais;
