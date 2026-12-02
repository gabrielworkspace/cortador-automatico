'use strict';
/**
 * O Motor Local aprende com quem usa: quando a pessoa estica ou encurta um
 * clipe no editor, ela mostra o tamanho que funciona pro canal dela. Isso
 * fica guardado SO no PC dela (aprendizado.json na pasta de dados), nunca
 * sai pra internet, e vira a duracao ideal na hora de escolher os cortes -
 * sempre dentro do minimo e maximo que ela escolheu na tela.
 */

const fs = require('fs');
const path = require('path');
const pastas = require('./pastas');

const MAX_REGISTROS = 200;
const MINIMO_PRA_USAR = 5;

function arquivo() {
  return path.join(pastas.dados(), 'aprendizado.json');
}

function ler() {
  try { return JSON.parse(fs.readFileSync(arquivo(), 'utf8')) || { ajustes: [] }; } catch (_) { return { ajustes: [] }; }
}

/** Guarda um ajuste feito no editor (so quando mudou de verdade o tamanho). */
function registrarAjuste(perfil, duracaoAntes, duracaoDepois) {
  try {
    const a = Number(duracaoAntes), d = Number(duracaoDepois);
    if (!(a > 0 && d > 0) || Math.abs(a - d) < 1.5) return;
    const dados = ler();
    dados.ajustes = (dados.ajustes || []).concat([{ quando: new Date().toISOString(), perfil: perfil === 'fala' ? 'fala' : 'jogo', antes: a, depois: d }])
      .slice(-MAX_REGISTROS);
    fs.mkdirSync(path.dirname(arquivo()), { recursive: true });
    fs.writeFileSync(arquivo(), JSON.stringify(dados, null, 1), 'utf8');
  } catch (_) { }
}

/**
 * Duracao que a pessoa prefere pra esse tipo de video (mediana dos tamanhos
 * finais que ela deixou no editor), ou null se ainda nao tem ajustes que bastem.
 */
function duracaoPreferida(perfil) {
  const grupo = perfil === 'fala' ? 'fala' : 'jogo';
  const finais = (ler().ajustes || []).filter((x) => x.perfil === grupo).slice(-40).map((x) => x.depois).sort((a, b) => a - b);
  if (finais.length < MINIMO_PRA_USAR) return null;
  const meio = finais[Math.floor(finais.length / 2)];
  return Math.max(15, Math.min(90, Math.round(meio)));
}

module.exports = { registrarAjuste, duracaoPreferida };
