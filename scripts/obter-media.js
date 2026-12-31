// Garante que as imagens e vídeos do portfólio (cerca de 79 MB) existem antes do build.
// Num deploy pelo GitHub já vêm no repositório e este script não faz nada.
// Num deploy por ZIP leve, descarrega-os do repositório público, numa versão fixa.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const COMMIT = '8283aacd7f4a473797dc3ec50e87816339b4ff22';
const REPO = 'rickardovidal/portfolio-pern-app';
const destino = path.join(__dirname, '../frontend/public/portfolio');

async function main() {
    if (fs.existsSync(destino)) {
        console.log('Media do portfólio já presente.');
        return;
    }
    console.log('A descarregar a media do portfólio...');
    const resposta = await fetch(`https://codeload.github.com/${REPO}/tar.gz/${COMMIT}`);
    if (!resposta.ok) throw new Error(`GitHub respondeu ${resposta.status}`);

    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'media-'));
    const arquivo = path.join(temp, 'repo.tar.gz');
    fs.writeFileSync(arquivo, Buffer.from(await resposta.arrayBuffer()));

    execFileSync('tar', ['-xzf', arquivo, '-C', temp]);
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.cpSync(path.join(temp, `portfolio-pern-app-${COMMIT}`, 'frontend/public/portfolio'), destino, { recursive: true });
    fs.rmSync(temp, { recursive: true, force: true });
    console.log('Media do portfólio pronta.');
}

main().catch((erro) => {
    console.error('Falha ao obter a media:', erro.message);
    process.exit(1);
});
