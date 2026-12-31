// Converte a base de dados PostgreSQL do portfólio num ficheiro .sql para MySQL/MariaDB.
// Uso: node scripts/exportar-para-mysql.js <endereço-postgres> <ficheiro.sql>
// Só lê a origem; ids, datas e passwords encriptadas são copiados tal como estão.
const fs = require('fs');
const { Client, types } = require('pg');
const mysql = require('mysql2');

// Datas em texto UTC, para não haver conversões de fuso horário
types.setTypeParser(1184, (v) => v);

// Ordem que respeita as chaves estrangeiras
const TABELAS = [
    'tipos_clientes', 'tipos_servicos', 'estados_projeto', 'utilizadors', 'clientes', 'servicos',
    'projetos', 'projetos_servicos', 'tarefas', 'faturas', 'pagamentos', 'documentos', 'contact_messages'
];

const valor = (v) => {
    if (typeof v === 'boolean') return v ? '1' : '0';
    return mysql.escape(v);
};

async function main() {
    const [origem, destino] = process.argv.slice(2);
    if (!origem || !destino) throw new Error('Indicar o endereço PostgreSQL e o ficheiro de destino');

    const remoto = !/@(localhost|127\.0\.0\.1)/.test(origem);
    const pg = new Client({ connectionString: origem, ssl: remoto ? { rejectUnauthorized: false } : false });
    await pg.connect();
    await pg.query("SET TIME ZONE 'UTC'");

    // Avisar se existir alguma tabela que não esteja na lista
    const { rows: existentes } = await pg.query("SELECT table_name t FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'");
    const extra = existentes.map((r) => r.t).filter((t) => !TABELAS.includes(t));
    if (extra.length) console.warn('ATENÇÃO, tabelas não incluídas:', extra.join(', '));

    const linhas = ['SET NAMES utf8mb4;', "SET time_zone = '+00:00';", 'START TRANSACTION;'];
    for (const tabela of TABELAS) {
        if (!existentes.some((r) => r.t === tabela)) { console.warn(`${tabela}: não existe na origem`); continue; }
        const { rows, fields } = await pg.query(`SELECT * FROM "${tabela}" ORDER BY 1`);
        const colunas = fields.map((f) => `\`${f.name}\``).join(', ');
        const datas = new Set(fields.filter((f) => f.dataTypeID === 1184).map((f) => f.name));
        for (const linha of rows) {
            const valores = fields.map((f) => {
                const v = linha[f.name];
                // "2026-01-02 03:04:05.678+00" -> "2026-01-02 03:04:05" (precisão das colunas MySQL)
                return datas.has(f.name) && v ? valor(String(v).slice(0, 19)) : valor(v);
            });
            linhas.push(`INSERT INTO \`${tabela}\` (${colunas}) VALUES (${valores.join(', ')});`);
        }
        console.log(`${tabela}: ${rows.length}`);
    }
    linhas.push('COMMIT;', '');
    fs.writeFileSync(destino, linhas.join('\n'));
    await pg.end();
}

main().catch((erro) => { console.error(erro.message); process.exit(1); });
