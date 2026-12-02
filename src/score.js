'use strict';
const { combinar: combinarIntencao } = require('./intencao');
/**
 * Encontra os trechos com mais cara de viral dentro da transcricao.
 *
 * A ideia: quebrar a fala em frases, montar todas as janelas de 28s a 62s que
 * comecam e terminam em frase inteira, e dar nota pra cada uma. A nota mistura
 * o que faz um corte segurar o dedo do espectador: gancho na abertura, curiosidade,
 * virada, numero, emocao, energia da voz e um fechamento que nao corta no meio.
 */

const MIN_DUR = 18;
const MAX_DUR = 62;
const DUR_IDEAL = 30;

// ---------------------------------------------------------------- lexicos pt-br

const GANCHO_ABERTURA = [
  /\bo segredo\b/i, /\ba verdade (e|é|sobre)\b/i, /\bningu[eé]m (te )?(conta|fala|ensina)\b/i,
  /\bpoucas pessoas sabem\b/i, /\ba maioria das pessoas\b/i, /\bo que ningu[eé]m (te )?(fala|conta)\b/i,
  /\bvoc[eê] (nunca|jamais)\b/i, /\bvoc[eê] sabia\b/i, /\bpresta aten[cç][aã]o\b/i,
  /\bescuta (isso|aqui|s[oó])\b/i, /\bolha (isso|s[oó]|bem)\b/i, /\bdeixa eu te (contar|falar|explicar)\b/i,
  /\bvou te (contar|falar|mostrar|ensinar|dar)\b/i, /\bisso (vai|aqui vai) te\b/i,
  /\bse voc[eê] (quer|tem|est[aá]|fizer|nunca|acha|acredita)\b/i, /\b(para|pare) de\b/i,
  /\bnunca mais\b/i, /\b(o|esse|o maior) erro\b/i, /\bo problema (e|é)\b/i,
  /\bacontece que\b/i, /\bimagina (s[oó]|que|voc[eê])\b/i, /\bsabe (por que|porque|qual|o que)\b/i,
  /\bexistem? (dois|tr[eê]s|quatro|cinco|\d+)\b/i, /\bpresta bem aten[cç][aã]o\b/i,
  /\ba real (e|é)\b/i, /\bvou ser (sincero|honesto|direto)\b/i, /\bningu[eé]m fala sobre\b/i,
  /\bmuita gente (n[aã]o|acha|pensa)\b/i, /\bo que aconteceu\b/i, /\bpode parecer (loucura|estranho)\b/i,
];

const CURIOSIDADE = [
  /\bsegredo\b/i, /\bverdade\b/i, /\bdescobri\b/i, /\bdescoberta\b/i, /\bningu[eé]m sabe\b/i,
  /\bpulo do gato\b/i, /\bmacete\b/i, /\btruque\b/i, /\batalho\b/i, /\bna real\b/i,
  /\bo que acontece (e|é)\b/i, /\brevela[cç][aã]o\b/i, /\bbastidor(es)?\b/i, /\bescondid[oa]\b/i,
];

const CONTRASTE = [
  /\bmas\b/i, /\bpor[eé]m\b/i, /\bs[oó] que\b/i, /\bna verdade\b/i, /\bacontece que\b/i,
  /\bo detalhe (e|é)\b/i, /\bo problema (e|é)\b/i, /\bacontece o seguinte\b/i, /\bem vez de\b/i,
  /\bao inv[eé]s de\b/i, /\bs[oó] que n[aã]o\b/i, /\bpelo contr[aá]rio\b/i,
];

const EMOCAO = [
  /\babsurdo\b/i, /\binsano\b/i, /\bimpressionante\b/i, /\bchocante\b/i, /\bincr[ií]vel\b/i,
  /\bgigante\b/i, /\bbrutal\b/i, /\bcaramba\b/i, /\bnossa\b/i, /\bs[eé]rio\b/i, /\bloucura\b/i,
  /\bbizarro\b/i, /\bsensacional\b/i, /\bperfeito\b/i, /\bmedo\b/i, /\bdor\b/i, /\braiva\b/i,
  /\bfracasso\b/i, /\bquebrei\b/i, /\bfundo do po[cç]o\b/i, /\bmudou (a )?minha vida\b/i,
  /\bnunca\b/i, /\bjamais\b/i, /\bsempre\b/i, /\bdemais\b/i, /\bmuito louco\b/i, /\bpesado\b/i,
];

const RESULTADO = [
  /\br\$\s?\d/i, /\b\d+\s?(mil|milh[oõ]es|milh[aã]o)\b/i, /\bfaturei\b/i, /\bganhei\b/i,
  /\blucro\b/i, /\bdobrei\b/i, /\btriplic\w+\b/i, /\b\d+\s?(%|por cento)\b/i, /\bresultado\b/i,
  /\bem \d+ (dias|semanas|meses|anos)\b/i, /\bdo zero\b/i, /\bprimeiro milh[aã]o\b/i,
];

const HISTORIA = [
  /\bquando eu\b/i, /\baconteceu comigo\b/i, /\bna minha (vida|[eé]poca|casa)\b/i,
  /\beu (vi|testei|tentei|passei|perdi|comecei|errei)\b/i, /\bminha experi[eê]ncia\b/i,
  /\bum dia\b/i, /\bteve uma vez\b/i, /\bo cara (me|chegou|falou)\b/i,
];

const PERGUNTA = [
  /\?/, /\bpor que\b/i, /\bcomo (voc[eê]|fazer|que|assim)\b/i, /\bo que (voc[eê]|acontece|fazer)\b/i,
  /\bqual (a|o|e|é)\b/i, /\bvoc[eê] j[aá]\b/i, /\bser[aá] que\b/i, /\bquantas? vezes\b/i,
];

const ACIONAVEL = [
  /\bprimeir[oa] (passo|coisa)\b/i, /\bsegund[oa]\b/i, /\bterceir[oa]\b/i, /\bpasso \d/i,
  /\bvoc[eê] (tem|precisa|deve)\b/i, /\banota (isso|a[ií])\b/i, /\bfa[cz](a|e) (isso|assim)\b/i,
  /\bcome[cç]a (por|com|hoje)\b/i, /\ba dica (e|é)\b/i, /\bregra n[uú]mero\b/i,
];

// ---- o que a pesquisa mostrou que prende (30/11/2026) ----
// Berger e Milkman (Wharton): espalha o que AGITA (espanto, raiva, tensao,
// empolgacao); tristeza e calma espalham menos. Ghasemi et al. 2026 (33 mil
// episodios de podcast): o que engaja e o clima MUDAR de direcao varias vezes.
// Loewenstein: uma duvida aberta prende ate a resposta.

// Clima de cada frase: pra cima ou pra baixo. As trocas entre os dois sao as "viradas".
const CLIMA_BOM = [
  /\bk{3,}\w*/i, /\b(?:ha){2,}h?\b/i, /\brindo\b/i, /\brisada\b/i, /\bfeliz\b/i, /\balegria\b/i,
  /\bamei\b/i, /\bamo\b/i, /\blind[oa]\b/i, /\bperfeito\b/i, /\bincr[ií]vel\b/i,
  /\bsensacional\b/i, /\bconsegui(mos)?\b/i, /\bganhei\b/i, /\bganhamos\b/i, /\bvenci\b/i,
  /\bvit[oó]ria\b/i, /\bdeu certo\b/i, /\bfinalmente\b/i, /\bshow\b/i, /\bmaravilh\w*/i,
  /\bufa\b/i, /\baliviad[oa]\b/i, /\bsalvou\b/i, /\buhul\b/i, /\bisso a[ií]\b/i, /\bgostei\b/i,
  /\bmuito bom\b/i, /\bque del[ií]cia\b/i, /\bescapei\b/i, /\brar[oa]\b/i, /\blend[aá]ri[oa]\b/i,
];
const CLIMA_RUIM = [
  /\bmedo\b/i, /\braiva\b/i, /\b[oó]dio\b/i, /\btriste\b/i, /\bchorei\b/i, /\bperdi\b/i,
  /\bperdemos\b/i, /\bmorri\b/i, /\bmorreu\b/i, /\bdeu ruim\b/i, /\bdeu errado\b/i, /\berrei\b/i,
  /\bque droga\b/i, /\bdroga!/i, /\bsocorro\b/i, /\bdesespero\b/i, /\bp[aâ]nico\b/i, /\bbriga\b/i,
  /\btreta\b/i, /\bmentira\b/i, /\broubaram\b/i, /\bquebrou\b/i, /\bbugou\b/i, /\bfracasso\b/i,
  /\bpior\b/i, /\bhorr[ií]vel\b/i, /\bp[eé]ssimo\b/i, /\bvergonha\b/i, /\bnervos[oa]\b/i,
  /\btens[oa]\b/i, /\bperigo\b/i, /\bfudeu\b/i, /\bferrou\b/i, /\bme ferrei\b/i, /\bazar\b/i,
];

// Emocao que agita (espanto, raiva, medo, tensao): a que mais faz compartilhar.
const AGITA = [
  /\bmeu deus\b/i, /\bn[aã]o acredito\b/i, /\bsocorro\b/i, /\bsurreal\b/i,
  /(?:^|[.!?,]\s*)(?:mano,? |cara,? |nossa,? )?que isso\b/i,
  /\binsano\b/i, /\bchocante\b/i, /\bbizarro\b/i, /\bloucura\b/i, /\braiva\b/i, /\b[oó]dio\b/i,
  /\bmedo\b/i, /\bp[aâ]nico\b/i, /\bdesespero\b/i, /\birritad[oa]\b/i, /\brevoltad[oa]\b/i,
  /\bcaraca\b/i, /\bcaramba\b/i, /\bnossa senhora\b/i, /\bmano do c[eé]u\b/i, /\bcorre+\b/i,
  /\bexplodiu\b/i, /\bimposs[ií]vel\b/i, /\bnunca vi\b/i, /\bt[oô] passando mal\b/i,
];
// Briga, treta, polemica: conflito e o que mais aparece nos clipes mais vistos da Twitch.
const CONFLITO = [
  /\btreta\b/i, /\bbriga\w*\b/i, /\bdiscuss[aã]o\b/i, /\bdiscordo\b/i, /\bpol[eê]mic\w+\b/i,
  /\bmentira\b/i, /\bmentiu\b/i, /\bxing\w+\b/i, /\bcancelad\w+\b/i, /\bgolpe\b/i,
  /\besc[aâ]ndalo\b/i, /\bacusa\w*\b/i, /\bamea[cç]\w+\b/i, /\bfalou mal\b/i, /\bcala a boca\b/i,
];
// Emocao que desanima: espalha menos (so pesa quando nao tem nada que agite junto).
const DESANIMA = [
  /\btriste(za)?\b/i, /\bsaudade\b/i, /\bcansad[oa]\b/i, /\bcansei\b/i, /\bdesanimad[oa]\b/i,
  /\bdeprimid[oa]\b/i, /\bdepress[aã]o\b/i, /\bt[eé]dio\b/i, /\btanto faz\b/i,
  /\bsono\b/i, /\bchato\b/i,
];
// Sinais de que a duvida aberta no comeco foi respondida.
const RESPOSTA = [
  /\ba resposta\b/i, /\bresultado\b/i, /\bno final\b/i, /\bacabou que\b/i, /\bdescobri\b/i,
  /\b[eé] por isso\b/i, /\bfoi por isso\b/i, /\bo motivo\b/i, /\bsimplesmente\b/i,
  /\baconteceu que\b/i, /\bdeu (certo|ruim|errado)\b/i, /\bganhei\b/i, /\bperdi\b/i,
  /\bconsegui\b/i, /\bveio\b/i, /\bsaiu\b/i, /\bfoi (a[ií]|ent[aã]o) que\b/i, /\bpor causa d\w+\b/i,
];
// Duvida aberta (alem do lexico de pergunta)
const DUVIDA = [
  /\bsabe (por que|porque|qual|o que|quem|quanto)\b/i, /\bo que aconteceu\b/i, /\bser[aá] que\b/i,
  /\badivinh\w*\b/i, /\bvoc[eê] n[aã]o vai acreditar\b/i, /\bolha o que\b/i, /\bquer saber\b/i,
  /\bpor que (ser[aá]|isso|ele|ela)\b/i, /\bqual (foi|[eé]) o\b/i, /\bvou te contar\b/i,
];

/** Clima de uma frase: +1 pra cima, -1 pra baixo, 0 neutro. */
function climaDaFrase(texto) {
  const b = contar(texto, CLIMA_BOM);
  const r = contar(texto, CLIMA_RUIM);
  return b > r ? 1 : r > b ? -1 : 0;
}

/**
 * Quantas vezes o clima troca de direcao no corte (rindo -> tenso -> aliviado).
 * Frases neutras nao contam: so a troca de um clima pro outro.
 */
function viradasDeClima(frases) {
  let ultimo = 0, viradas = 0;
  for (const f of frases) {
    const c = climaDaFrase(f.texto);
    if (!c) continue;
    if (ultimo && c !== ultimo) viradas++;
    ultimo = c;
  }
  return viradas;
}

/**
 * Ondas na voz: blocos de 4s em que o volume sobe e desce de verdade.
 * Em live de jogo a transcricao erra, entao o som conta a virada que a fala nao conta.
 */
function ondasDeEnergia(energia, inicio, fim) {
  if (!energia || energia.length < 8) return 0;
  const blocos = [];
  for (let t = inicio; t + 2 <= fim; t += 4) blocos.push(energiaDaJanela(energia, t, Math.min(fim, t + 4)).media);
  let dir = 0, ondas = 0;
  for (let i = 1; i < blocos.length; i++) {
    const d = blocos[i] - blocos[i - 1];
    if (Math.abs(d) < 0.15) continue;
    const s = d > 0 ? 1 : -1;
    if (dir && s !== dir) ondas++;
    dir = s;
  }
  return ondas;
}

/**
 * Vocabulario do publico infantil de games (8 a 12 anos): Roblox, abertura de
 * carta, sorteio, pet raro. Aqui ninguem para o dedo por argumento - para por
 * raridade, numero absurdo, sorte e reacao. O lexico de cima, de podcast
 * adulto ("o segredo e", "a maioria das pessoas"), nao encosta nesse publico.
 */
const GANCHO_KIDS = [
  /\bolha (o que|isso|s[oó]|a[ií]|esse|essa)\b/i, /\bn[aã]o acredito\b/i,
  /\bvem comigo\b/i, /\badivinh\w*\b/i, /\bchut\w*\b/i,
  /\bvamos (abrir|tentar|ver)\b/i, /\bvou abrir\b/i, /\bo que ser[aá] que\b/i,
  /\bser[aá] que (vem|veio|vai|eu|ele)\b/i, /\bt[aá] vendo (isso|essa|esse)\b/i,
  /\bprimeira vez\b/i, /\bnunca vi\b/i, /\bimposs[ií]vel\b/i,
  /\bum em um milh[aã]o\b/i, /\bacabei de\b/i, /\bfinalmente\b/i,
  /\bmais rar[oa]\b/i, /\bmais car[oa]\b/i, /\bmelhor do jogo\b/i,
  /\bvale a pena\b/i, /\bquanto (custa|vale|deu|ser[aá])\b/i, /\bdeu ruim\b/i,

  // O que mais prende crianca de 8 a 16 em video de jogo: a abertura em si,
  // o momento da revelacao, e a comparacao "quem tem o melhor".
  /\bvou (abrir|tentar|testar|comprar|gastar)\b/i,
  /\bacabou de (vir|sair|aparecer)\b/i,
  /\bveio (o|um|uma|meu)\b/i, /\bsaiu (o|um|uma)\b/i,
  /\bconsegui (o|um|uma)\b/i, /\bpeguei (o|um|uma)\b/i,
  /\bmais forte do (jogo|servidor)\b/i, /\bmais caro do (jogo|servidor)\b/i,
  /\bquem (tem|ganha|vence)\b/i, /\bdesafio\b/i, /\bapost\w*\b/i,
  /\bgastei\b/i, /\bpaguei\b/i, /\btroquei\b/i,
  /\bninguem (tem|consegue|conseguiu)\b/i, /\bningu[eé]m (tem|consegue|conseguiu)\b/i,
  /\bo [uú]ltimo\b/i, /\bfalta (s[oó]|um|uma)\b/i,
];

const EMOCAO_KIDS = [
  /\brar[oa]\b/i, /\blend[aá]ri[oa]\b/i, /\bsecret[oa]\b/i, /\bm[ií]tic[oa]\b/i,
  /\bexclusiv[oa]\b/i, /\bmuta[cç][aã]o\b/i, /\bgigante\b/i, /\bhuge\b/i,
  /\bsorte\b/i, /\bazar\b/i, /\bvalios[oa]\b/i, /\bbrilhante\b/i, /\bdourad[oa]\b/i,
  /\bshiny\b/i, /\bcarta\b/i, /\bpok[eé]mon\b/i, /\bpack\b/i, /\bbooster\b/i,
  /\bmais forte\b/i, /\bop\b/i, /\bbugad[oa]\b/i, /\bquebrad[oa]\b/i,
  /\bplatina\b/i, /\bespecial\b/i, /\bnovo\b/i, /\bpremio\b/i, /\bpr[eê]mio\b/i,
];

/**
 * Live de GTA 6. O que para o dedo aqui e a situacao saindo do controle:
 * policia na cola, carro capotando, morte absurda, bug, assalto, e o
 * streamer gritando em cima disso. Entra por cima do lexico de games.
 */
const GANCHO_GTA = [
  /\bcorre+\b/i, /\bfoge+\b/i, /\bsai da[ií]\b/i, /\bvai vai vai\b/i, /\bsegura\b/i,
  /\bn[aã]o (acredito|[eé] poss[ií]vel)\b/i, /\bmeu deus\b/i, /\bmorri\b/i, /\bmorreu\b/i,
  /\bmatei\b/i, /\bmataram\b/i, /\bexplodiu\b/i, /\bcapotou\b/i, /\bbateu\b/i,
  /\bo que (foi|aconteceu|[eé]) isso\b/i, /\bc[eê] viu (isso|aquilo)\b/i, /\bolha (ele|ela|isso|o cara)\b/i,
  /\bvem (pra c[aá]|comigo)\b/i, /\bbora (roubar|assaltar|fugir)\b/i, /\bperdi (eles|tudo)\b/i,
  /\bescapei\b/i, /\bconsegui (fugir|escapar)\b/i, /\bbugou\b/i, /\bque bug\b/i,
];

const EMOCAO_GTA = [
  /\bgta\b/i, /\bvice city\b/i, /\bleonida\b/i, /\bpol[ií]cia\b/i, /\bviatura\b/i,
  /\bhelic[oó]ptero\b/i, /\bestrelas?\b/i, /\bprocurad[oa]\b/i, /\bpersegui[cç][aã]o\b/i,
  /\bfuga\b/i, /\bassalto\b/i, /\broubo\b/i, /\bbanco\b/i, /\btiro(teio)?\b/i,
  /\bacidente\b/i, /\bjacar[eé]\b/i, /\bbug\b/i, /\bglitch\b/i, /\bmapa\b/i,
  /\blucia\b/i, /\bjason\b/i, /\bcarro\b/i, /\bmoto\b/i, /\bavi[aã]o\b/i, /\blancha\b/i,
  /\bkkk+\b/i, /\bkkkk\w*\b/i, /\bhaha\w*\b/i, /\bmano do c[eé]u\b/i, /\bque isso\b/i,
];

const LEXICO_DA_SESSAO = {
  // o vocabulario de GTA so soma ponto quando aparece na fala: vale pra tudo
  padrao: { gancho: GANCHO_GTA, emocao: EMOCAO_GTA },
};

// Comecar com isso significa que o corte pega o assunto pela metade.
const ABERTURA_RUIM = /^(ent[aã]o|mas|e|a[ií]|porque|por[eé]m|da[ií]|s[oó] que|tamb[eé]m|ou seja|isso|ele|ela|eles|elas|esse|essa|aquilo|aquele|aquela|ali|l[aá]|tipo assim|inclusive|ali[aá]s|enfim|tanto que|que nem|nisso|nessa|nesse)\b/i;

const FILLERS = /\b(n[eé]|tipo|assim|hum+|ahn+|sabe|entendeu|beleza)\b/gi;

// Lixo de live: leitura de sub, pix, donate, salve e recados de canal.
// Trazem numeros ("10 reais", "12 meses") e perguntas ("tudo bem?") que antes
// enganavam o algoritmo como se fossem ganchos virais.
const LIXO_DE_LIVE = [
  /\b(valeu|obrigad[oa]|brigad[aã]o|agrade[cç]o|tamo junto)\s+(pel[oa]s?\s+|a[ií]\s+)?(\d+\s*)?(sub|subs|inscrit\w*|bits|donate|doa[cç][aã]o|pix|reais|meses|presente|gift|membro|apoio|raid|host)\b/i,
  /\b(\d+\s*meses\s+de\s+sub|prime\s+sub|sub\s+prime|mandou\s+\d+\s*(reais|bits|no\s+pix)|pix\s+de\s+\d+|resgatou\s+com\s+pontos|novo\s+sub|renov\w+\s+o\s+sub|obrigado\s+pela\s+raid)\b/i,
  /\b(um\s+salve\s+pr[oa]|manda\s+um\s+salve|salve\s+a[ií]\s+pr[oa]|bem[- ]vind[oa]s?\s+[aà]\s+live|boa\s+(noite|tarde)\s+chat|bom\s+dia\s+chat)\b/i,
  /\b(deixa\s+o\s+like|se\s+inscrev\w+\s+no\s+canal|ativa\s+o\s+sininho|usa\s+o\s+cupom|c[oó]digo\s+promocional|patrocinad\w+\s+por|link\s+(aqui\s+)?na\s+descri[cç][aã]o|j[aá]\s+volto\s+chat|vou\s+(no\s+banheiro|pegar\s+[aá]gua)|tela\s+de\s+espera|o\s+[aá]udio\s+t[aá]\s+bom|t[aá]\s+dando\s+pra\s+ouvir|testando\s+o\s+microfone)\b/i,
];

// ---------------------------------------------------------------- utilidades

function contar(texto, lista) {
  let n = 0;
  for (const re of lista) if (re.test(texto)) n++;
  return n;
}

function normalizarTexto(s) {
  return (s || '').replace(/\s+/g, ' ').trim();
}

function mmss(s) {
  s = Math.max(0, Math.round(s || 0));
  const m = Math.floor(s / 60);
  return m + ':' + String(s % 60).padStart(2, '0');
}

/**
 * Se o trecho repete fala de um corte que ja existe. Encostar um pouquinho
 * (a respiracao antes da primeira frase) passa; repetir conteudo, nao.
 * @param {object} janela  { inicio, fim }
 * @param {Array} evitar   [{ inicio, fim }] dos cortes que ja existem
 */
function bateComExistente(janela, evitar) {
  if (!evitar || !evitar.length) return false;
  const folga = Math.min(3, (janela.fim - janela.inicio) * 0.1);
  return evitar.some((e) => Math.min(e.fim, janela.fim) - Math.max(e.inicio, janela.inicio) > folga);
}

/** Se a janela passa das bordas do trecho que a pessoa marcou (meio segundo de folga). */
function foraDoTrecho(janela, trecho) {
  if (!trecho) return false;
  return janela.inicio < trecho.inicio - 0.5 || janela.fim > trecho.fim + 0.5;
}

// ---------------------------------------------------------------- frases

/** Junta as palavras da transcricao numa lista unica e limpa. */
function achatarPalavras(transcricao) {
  const palavras = [];
  for (const seg of transcricao.segmentos || []) {
    for (const p of seg.palavras || []) {
      const texto = normalizarTexto(p.texto);
      if (!texto) continue;
      palavras.push({ inicio: p.inicio, fim: p.fim, texto, conf: p.conf == null ? 1 : p.conf });
    }
  }
  palavras.sort((a, b) => a.inicio - b.inicio);
  return palavras;
}

/** Quebra em frases respeitando pontuacao e pausas reais, sem partir oracao ao meio. */
function montarFrases(palavras) {
  const frases = [];
  let atual = [];
  let pausaAnterior = 2;
  let anteriorPontuada = true;

  for (let i = 0; i < palavras.length; i++) {
    const p = palavras[i];
    const prox = palavras[i + 1];
    atual.push(p);

    const terminaPontuacao = /[.!?…]["')\]]?$/.test(p.texto);
    const terminaVirgula = /[,:;—–-]$/.test(p.texto);
    const pausa = prox ? prox.inicio - p.fim : Infinity;
    // Evita partir no meio da frase: so quebra sem ponto se houver pausa de
    // respiracao ou virgula depois de 24+ palavras (teto de seguranca em 42).
    const quebraSuave = atual.length >= 24 && (terminaVirgula || pausa >= 0.35);
    const longaDemais = atual.length >= 42;

    if (terminaPontuacao || pausa >= 0.72 || quebraSuave || longaDemais || !prox) {
      const pausaDepois = pausa === Infinity ? 2 : pausa;
      frases.push({
        inicio: atual[0].inicio,
        fim: atual[atual.length - 1].fim,
        texto: normalizarTexto(atual.map((w) => w.texto).join(' ')),
        palavras: atual,
        comecaCompleta: anteriorPontuada || pausaAnterior >= 0.65,
        terminaCompleta: terminaPontuacao,
        terminaFirme: terminaPontuacao || pausaDepois >= 0.95,
        pausaAntes: pausaAnterior,
        pausaDepois: pausaDepois,
      });
      pausaAnterior = pausaDepois;
      anteriorPontuada = terminaPontuacao;
      atual = [];
    }
  }
  return frases;
}

// ---------------------------------------------------------------- energia do audio

/**
 * RMS por segundo, normalizado de 0 a 1. Serve pra perceber onde a pessoa
 * levantou a voz, riu, enfatizou - costuma coincidir com o momento bom.
 */
function energiaDaJanela(energia, inicio, fim) {
  if (!energia || !energia.length) return { media: 0.5, pico: 0.5, variacao: 0.3 };
  const a = Math.max(0, Math.floor(inicio));
  const b = Math.min(energia.length - 1, Math.ceil(fim));
  if (b <= a) return { media: 0.5, pico: 0.5, variacao: 0.3 };

  let soma = 0, pico = 0, n = 0;
  for (let i = a; i <= b; i++) { soma += energia[i]; pico = Math.max(pico, energia[i]); n++; }
  const media = n ? soma / n : 0;

  let varSoma = 0;
  for (let i = a; i <= b; i++) varSoma += Math.pow(energia[i] - media, 2);
  const desvio = n ? Math.sqrt(varSoma / n) : 0;

  return { media, pico, variacao: desvio };
}

// ---------------------------------------------------------------- nota

// Fatores que dependem do que foi DITO - em live de jogo valem pela confianca da fala
const FATORES_DA_FALA = new Set([
  'Gancho nos 3 primeiros segundos', 'Abre com impacto', 'Abre direto no gancho', 'Gancho logo no comeco',
  'Promete revelar algo', 'Tem virada de raciocinio', 'Traz numero / resultado concreto', 'Carga emocional alta',
  'Faz pergunta pro espectador', 'Conta historia pessoal', 'Entrega algo aplicavel', 'Termina puxando resposta',
  'Termina com impacto', 'Clima muda de direcao no corte', 'Emocao que agita (espanto, raiva, tensao)',
  'Tem conflito ou treta', 'Abre uma duvida e responde no final',
]);
const RISADA_JOGO = /\b(k{3,}\w*|(?:ha){2,}h?|(?:he){3,}|rs(?:rs)+|risos?)\b/i;
const LANCE_DE_JOGO = [
  /\b(ace|clutch|headshot|na cabe[cç]a|matei|matou|amassei|amassou|limpei|limpou)\b/i,
  /\b(ganhamos|ganhei|vit[oó]ria|booyah|virada|virou)\b/i,
  /\b(morri|morreu|perdemos|tiltei|me ferrei|deu ruim)\b/i,
  /\b(fugi|fugiu|escapei|escapou|policia|procurado|estrela)\b/i,
  /\b(chefe|boss|drop|dropou|lend[aá]rio|loot)\b/i,
  /\b(um contra|1v[1-5]|quadra|penta|triple)\b/i,
];

/** Quantos segundos do trecho estao no volume mais alto da live (10% mais altos). */
function segundosNoAlto(energia, inicio, fim) {
  if (!energia || energia.length < 30) return 0;
  if (energia._p90 == null) {
    const ord = energia.slice().sort((a, b) => a - b);
    Object.defineProperty(energia, '_p90', { value: ord[Math.floor(ord.length * 0.9)] || 1, enumerable: false });
  }
  let n = 0;
  for (let s = Math.max(0, Math.floor(inicio)); s < Math.min(energia.length, Math.ceil(fim)); s++) {
    if (energia[s] >= energia._p90 && energia[s] > 0.2) n++;
  }
  return n;
}

function pontuar(janela, energia, perfil, sessao, sons, durPreferida) {
  const texto = janela.texto;
  const primeira = janela.frases[0].texto;
  const segunda = janela.frases[1] ? janela.frases[1].texto : '';
  const motivos = [];
  let nota = 15; // base: um trecho neutro nao e zero, so nao e especial

  const kids = perfil !== "fala";   // reacao e auto atendem o publico de games
  let listaGancho = kids ? GANCHO_ABERTURA.concat(GANCHO_KIDS) : GANCHO_ABERTURA;
  let listaEmocao = kids ? EMOCAO.concat(EMOCAO_KIDS) : EMOCAO;
  const daSessao = LEXICO_DA_SESSAO[sessao];
  if (daSessao) {
    listaGancho = listaGancho.concat(daSessao.gancho);
    listaEmocao = listaEmocao.concat(daSessao.emocao);
  }

  // ---- o que TikTok, Shorts e Reels realmente medem ----
  // Os tres rankeiam por retencao: quanto do video a pessoa assistiu, se
  // reassistiu, se comentou. Nada disso acontece se os primeiros segundos
  // nao segurarem. Entao esses fatores pesam mais que qualquer outro.

  const todasPalavras = janela.frases.reduce((acc, f) => acc.concat(f.palavras), []);

  // Quanto tempo de silencio antes da primeira palavra do corte.
  // Comecar em silencio e a forma mais rapida de perder o espectador.
  const atrasoInicial = todasPalavras.length ? todasPalavras[0].inicio - janela.inicio : 0;

  // O que e dito nos 3 primeiros segundos - a janela que decide tudo.
  const limite3s = janela.inicio + 3;
  const texto3s = normalizarTexto(
    todasPalavras.filter((p) => p.inicio < limite3s).map((p) => p.texto).join(' ')
  );

  // Maior buraco de silencio no meio do corte.
  let maiorPausa = 0;
  for (let i = 1; i < todasPalavras.length; i++) {
    maiorPausa = Math.max(maiorPausa, todasPalavras[i].inicio - todasPalavras[i - 1].fim);
  }

  // 0a. Gancho nos 3 primeiros segundos - o fator numero um de retencao
  if (contar(texto3s, listaGancho) > 0) {
    nota += 14;
    motivos.push({ fator: 'Gancho nos 3 primeiros segundos', pontos: 14 });
  } else if (texto3s && (contar(texto3s, listaEmocao) > 0 || contar(texto3s, PERGUNTA) > 0 ||
                         /\d/.test(texto3s))) {
    nota += 6;
    motivos.push({ fator: 'Abre com impacto', pontos: 6 });
  }

  // 0b. Entra falando na hora
  if (atrasoInicial <= 0.35) {
    nota += 4;
    motivos.push({ fator: 'Entra falando na hora', pontos: 4 });
  } else if (atrasoInicial > 1.2) {
    nota -= 10;
    motivos.push({ fator: 'Comeca com silencio', pontos: -10 });
  }

  // 0c. Buraco de silencio no meio derruba a retencao; buraco enorme (> 4.5s)
  // quase sempre junta dois assuntos desconexos no mesmo corte.
  if (maiorPausa > 7.5) {
    nota -= 28;
    motivos.push({ fator: 'Mistura dois momentos separados por silencio', pontos: -28 });
  } else if (maiorPausa > 4.5) {
    nota -= 18;
    motivos.push({ fator: 'Silencio longo dividindo o assunto', pontos: -18 });
  } else if (maiorPausa > 2.2) {
    nota -= 9;
    motivos.push({ fator: 'Tem pausa morta no meio', pontos: -9 });
  } else if (maiorPausa > 1.5) {
    nota -= 4;
    motivos.push({ fator: 'Tem uma pausa longa', pontos: -4 });
  }

  // 0d. Energia dos primeiros segundos comparada ao resto do corte
  const e3 = energiaDaJanela(energia, janela.inicio, limite3s);
  const eTudo = energiaDaJanela(energia, janela.inicio, janela.fim);
  if (e3.media > eTudo.media * 1.08 && e3.media > 0.3) {
    nota += 6;
    motivos.push({ fator: 'Comeca com a voz no alto', pontos: 6 });
  }

  // 1. Gancho na abertura - o fator que mais decide se a pessoa fica.
  // Vale cheio se o gancho e a PRIMEIRA coisa dita; pela metade se vem na
  // segunda frase. Assim a janela que abre direto no gancho ganha da janela
  // que arrasta uma frase de enrolacao antes dele.
  const ganchoNaPrimeira = contar(primeira, listaGancho);
  const ganchoNaSegunda = contar(segunda, listaGancho);
  if (ganchoNaPrimeira > 0) {
    const p = Math.min(26, 14 + ganchoNaPrimeira * 7);
    nota += p;
    motivos.push({ fator: 'Abre direto no gancho', pontos: p });
  } else if (ganchoNaSegunda > 0) {
    const p = Math.min(11, 6 + ganchoNaSegunda * 3);
    nota += p;
    motivos.push({ fator: 'Gancho logo no comeco', pontos: p });
  }

  // 2. Curiosidade / revelacao
  const cur = contar(texto, CURIOSIDADE);
  if (cur > 0) {
    const p = Math.min(12, cur * 4);
    nota += p;
    motivos.push({ fator: 'Promete revelar algo', pontos: p });
  }

  // 3. Virada / contraste - quebra de expectativa segura o espectador
  const con = contar(texto, CONTRASTE);
  if (con > 0) {
    const p = Math.min(8, con * 3);
    nota += p;
    motivos.push({ fator: 'Tem virada de raciocinio', pontos: p });
  }

  const lixo = contar(texto, LIXO_DE_LIVE);

  // 4. Numero / resultado concreto (so vale se nao for leitura de pix/sub e se
  // tiver contexto real de resultado ou numero expressivo, nao "etapa 1" solto)
  const numerosGrandes = (texto.match(/\b\d{3,}([.,]\d+)?\b/g) || []).length;
  const res = lixo === 0 ? contar(texto, RESULTADO) : 0;
  if (lixo === 0 && (res > 0 || numerosGrandes > 0)) {
    const p = Math.min(10, numerosGrandes * 2 + res * 4);
    nota += p;
    motivos.push({ fator: 'Traz numero / resultado concreto', pontos: p });
  }

  // 5. Carga emocional
  const emo = contar(texto, listaEmocao);
  if (emo > 0) {
    const p = Math.min(10, Math.round(emo * 2.5));
    nota += p;
    motivos.push({ fator: 'Carga emocional alta', pontos: p });
  }

  // 6. Pergunta - puxa resposta mental e comentario
  const perg = contar(texto, PERGUNTA);
  if (perg > 0) {
    const p = Math.min(6, perg * 2);
    nota += p;
    motivos.push({ fator: 'Faz pergunta pro espectador', pontos: p });
  }

  // 7. Historia pessoal
  const hist = contar(texto, HISTORIA);
  if (hist > 0) {
    const p = Math.min(7, hist * 3);
    nota += p;
    motivos.push({ fator: 'Conta historia pessoal', pontos: p });
  }

  // 8. Conteudo acionavel
  const acao = contar(texto, ACIONAVEL);
  if (acao > 0) {
    const p = Math.min(7, Math.round(acao * 2.5));
    nota += p;
    motivos.push({ fator: 'Entrega algo aplicavel', pontos: p });
  }

  // 9. Energia da voz
  const e = energiaDaJanela(energia, janela.inicio, janela.fim);
  const bonusEnergia = e.media * 5 + e.variacao * 12;
  if (bonusEnergia > 2.5) {
    const p = Math.round(Math.min(8, bonusEnergia));
    nota += p;
    motivos.push({ fator: 'Voz com energia e variacao', pontos: p });
  }

  // 10. Ritmo de fala - muito lento cansa, muito rapido nao entra
  const totalPalavras = janela.frases.reduce((n, f) => n + f.palavras.length, 0);
  const ritmo = totalPalavras / Math.max(1, janela.fim - janela.inicio);
  if (ritmo >= 2.2 && ritmo <= 3.8) {
    nota += 5;
    motivos.push({ fator: 'Ritmo de fala bom', pontos: 5 });
  } else if (ritmo < 1.5) {
    nota -= 6;
    motivos.push({ fator: 'Fala arrastada demais', pontos: -6 });
  }

  // 11. Fecha a ideia em vez de cortar no meio
  const ultimaFrase = janela.frases[janela.frases.length - 1];
  if (ultimaFrase.terminaCompleta) {
    nota += 7;
    motivos.push({ fator: 'Fecha a ideia por completo', pontos: 7 });
  } else if (ultimaFrase.terminaFirme) {
    nota += 3;
    motivos.push({ fator: 'Fecha em pausa natural', pontos: 3 });
  } else {
    nota -= 13;
    motivos.push({ fator: 'Termina com a frase pela metade', pontos: -13 });
  }

  // Arco de energia (setup -> climax): corte viral cresce na metade final,
  // em vez de comecar alto no fim de outro assunto e morrer no meio.
  const meioT = janela.inicio + (janela.fim - janela.inicio) * 0.5;
  const ePrimeiraMetade = energiaDaJanela(energia, janela.inicio, meioT);
  const eSegundaMetade = energiaDaJanela(energia, meioT, janela.fim);
  if (eSegundaMetade.pico > ePrimeiraMetade.media * 1.38 && eSegundaMetade.pico > 0.28) {
    nota += 7;
    motivos.push({ fator: 'Cresce ate o climax no final', pontos: 7 });
  } else if ((janela.fim - janela.inicio) > 24 && eSegundaMetade.media < ePrimeiraMetade.media * 0.62) {
    nota -= 10;
    motivos.push({ fator: 'Perde a forca na metade final', pontos: -10 });
  }

  const dur = janela.fim - janela.inicio;

  // 11b. Viradas de clima (Ghasemi et al. 2026): rindo -> tenso -> aliviado
  // reacende a atencao a cada troca. Virada demais em pouco tempo vira
  // bagunca, entao o premio cai quando troca mais de uma vez a cada 8s.
  const viradas = viradasDeClima(janela.frases);
  const ondas = perfil !== 'fala' ? ondasDeEnergia(energia, janela.inicio, janela.fim) : 0;
  let pVirada = 0;
  if (viradas >= 1) {
    pVirada = viradas === 1 ? 3 : viradas <= 3 ? 6 : 8;
    if (viradas / Math.max(1, dur / 8) > 1) pVirada = 3;
  } else if (ondas >= 2) {
    pVirada = 3;
  }
  if (pVirada) {
    nota += pVirada;
    motivos.push({ fator: viradas ? 'Clima muda de direcao no corte' : 'Voz sobe e desce (ondas de emocao)', pontos: pVirada });
  }

  // 11c. Tipo de emocao (Berger e Milkman): espanto, raiva e tensao fazem
  // compartilhar; tristeza e desanimo, nao.
  const agita = contar(texto, AGITA);
  if (agita > 0) {
    const p = Math.min(8, 3 + agita * 2);
    nota += p;
    motivos.push({ fator: 'Emocao que agita (espanto, raiva, tensao)', pontos: p });
  } else if (contar(texto, DESANIMA) >= 2 && !RISADA_JOGO.test(texto)) {
    nota -= 4;
    motivos.push({ fator: 'Clima desanimado (espalha menos)', pontos: -4 });
  }
  // "nao era golpe", "nao teve briga": negado nao e conflito
  const textoSemNegado = texto.replace(/\bn[aã]o (era|[eé]|foi|teve|tem|houve)( nenhum[a]?| um[a]?)? \S+/gi, ' ');
  const briga = lixo === 0 ? contar(textoSemNegado, CONFLITO) : 0;
  if (briga > 0) {
    const p = Math.min(8, 4 + briga * 2);
    nota += p;
    motivos.push({ fator: 'Tem conflito ou treta', pontos: p });
  }

  // 11d. Duvida aberta cedo e respondida no fim (Loewenstein): a pessoa fica
  // ate saber. A duvida tem que nascer no primeiro terco e a resposta cair no
  // ultimo terco - pergunta solta no meio nao segura ninguem.
  const t1 = janela.inicio + dur / 3;
  const t2 = janela.fim - dur / 3;
  const comeco = normalizarTexto(janela.frases.filter((f) => f.inicio < t1).map((f) => f.texto).join(' '));
  const final = normalizarTexto(janela.frases.filter((f) => f.fim > t2).map((f) => f.texto).join(' '));
  const abreDuvida = contar(comeco, DUVIDA) > 0 || /\?/.test(comeco) || contar(comeco, CURIOSIDADE) > 0;
  if (abreDuvida && contar(final, RESPOSTA) > 0 && ultimaFrase.terminaFirme) {
    nota += 7;
    motivos.push({ fator: 'Abre uma duvida e responde no final', pontos: 7 });
  }

  // 12. Duracao. O que conta e a porcentagem assistida, nao os segundos.
  // Jogo/reacao: o lance precisa ser entendido rapido, entao ~30s e o ideal e
  // passar de 40s cobra caro. Conversa (podcast, aula): historia precisa de
  // espaco - Shorts acima de 41s engajaram 31% mais (Adobe), entao 28 a 45s
  // vale cheio e so cobra a partir dai.
  // Quem ja ajustou clipes no editor ensinou o tamanho que funciona pro canal
  // dele (aprendizado.js): ai a curva centra nesse tamanho.
  let pDur;
  if (durPreferida > 0) {
    pDur = Math.round(Math.max(-8, 6 - Math.abs(dur - durPreferida) * 0.3));
  } else if (perfil === 'fala') {
    if (dur <= 45) pDur = Math.round(Math.max(0, 6 - Math.max(0, 28 - dur) * 0.3));
    else pDur = Math.round(Math.max(-8, 6 - (dur - 45) * 0.8));
  } else if (dur <= 40) pDur = Math.round(Math.max(0, 6 - Math.abs(dur - 30) * 0.22));
  else pDur = Math.round(Math.max(-8, 6 - (dur - 40) * 0.55));

  if (pDur !== 0) {
    nota += pDur;
    motivos.push({
      fator: pDur > 0 ? 'Duracao boa pra terminar (' + Math.round(dur) + 's)'
                      : 'Longo demais pra taxa de conclusao (' + Math.round(dur) + 's)',
      pontos: pDur,
    });
  }

  // 13. Fecho que puxa comentario - comentario e compartilhamento sao os sinais
  // que mais aceleram a distribuicao depois da retencao.
  const ultima = janela.frases[janela.frases.length - 1].texto;
  if (/\?/.test(ultima) || contar(ultima, PERGUNTA) > 0) {
    nota += 7;
    motivos.push({ fator: 'Termina puxando resposta', pontos: 7 });
  } else if (contar(ultima, listaEmocao) > 0 || /[!]/.test(ultima)) {
    nota += 4;
    motivos.push({ fator: 'Termina com impacto', pontos: 4 });
  }

  // -- penalidades --

  // Lixo de live (agradecimento de sub/donate/pix, salve, recado de canal)
  if (lixo > 0) {
    const pLixo = -Math.min(34, lixo * 18);
    nota += pLixo;
    motivos.push({ fator: 'Interacao de sub / donate / recado da live', pontos: pLixo });
  }

  // Comeca em frase quebrada no meio do folego
  if (janela.frases[0].comecaCompleta === false) {
    nota -= 16;
    motivos.push({ fator: 'Comeca no meio de uma frase', pontos: -16 });
  }

  // Abre no meio do assunto - quem chega no corte nao viu o que veio antes
  if (ABERTURA_RUIM.test(primeira)) {
    nota -= 18;
    motivos.push({ fator: 'Comeca no meio do assunto', pontos: -18 });
  }

  // Primeira frase curta e sem gancho: quase sempre e sobra da fala anterior
  if (!ganchoNaPrimeira && primeira.split(/\s+/).length <= 6) {
    nota -= 7;
    motivos.push({ fator: 'Abre com frase solta', pontos: -7 });
  }

  // Vicio de linguagem demais
  const fillers = (texto.match(FILLERS) || []).length;
  const taxaFiller = fillers / Math.max(1, totalPalavras);
  if (taxaFiller > 0.045) {
    const p = -Math.min(10, Math.round(taxaFiller * 120));
    nota += p;
    motivos.push({ fator: 'Muito vicio de linguagem', pontos: p });
  }

  // Repeticao (o modelo travando ou a pessoa enrolando)
  const tokens = texto.toLowerCase().match(/[a-zà-ú]{4,}/g) || [];
  const unicos = new Set(tokens).size;
  const diversidade = unicos / Math.max(1, tokens.length);
  if (diversidade < 0.45) {
    nota -= 8;
    motivos.push({ fator: 'Repete muito as mesmas palavras', pontos: -8 });
  }

  // Transcricao insegura = provavel audio ruim ali
  const confMedia = janela.frases.reduce((s, f) => {
    const c = f.palavras.reduce((a, w) => a + (w.conf == null ? 1 : w.conf), 0) / Math.max(1, f.palavras.length);
    return s + c;
  }, 0) / Math.max(1, janela.frases.length);
  if (confMedia < 0.6) {
    nota -= 6;
    motivos.push({ fator: 'Audio confuso nesse trecho', pontos: -6 });
  }

  // ---- live de jogo (perfil automatico e de reacao) ----
  // O que vale num corte de jogo e o que ACONTECE (risada, grito, o lance), nao
  // a frase bonita. E com o som do jogo por cima a transcricao erra: uma frase
  // embaralhada nao pode ganhar ponto de "gancho" por acaso.
  if (perfil !== 'fala') {
    // 1. os pontos que vem da fala valem proporcionalmente ao quanto da pra confiar nela
    const fatorConf = Math.max(0.25, Math.min(1, (confMedia - 0.45) / 0.3));
    if (fatorConf < 1) {
      const daFala = motivos.filter((m) => m.pontos > 0 && FATORES_DA_FALA.has(m.fator));
      const corte = Math.round(daFala.reduce((s, m) => s + m.pontos, 0) * (1 - fatorConf));
      if (corte > 0) {
        nota -= corte;
        daFala.forEach((m) => { m.pontos = Math.round(m.pontos * fatorConf); });
      }
    }
    // 2. risada (o Whisper escreve "kkkk", "hahaha")
    if (RISADA_JOGO.test(texto)) {
      nota += 9;
      motivos.push({ fator: 'Tem risada', pontos: 9 });
    }
    // 3. grito: segundos no volume mais alto da live inteira (nao so do trecho)
    const alto = segundosNoAlto(energia, janela.inicio, janela.fim);
    if (alto >= 1) {
      const p = Math.min(10, 4 + alto * 2);
      nota += p;
      motivos.push({ fator: 'Grito / volume no alto da live', pontos: p });
    }
    // 4. vocabulario de jogo (so com fala confiavel)
    const lance = fatorConf >= 0.6 ? contar(texto, LANCE_DE_JOGO) : 0;
    if (lance > 0) {
      const p = Math.min(10, 4 + lance * 3);
      nota += p;
      motivos.push({ fator: 'Tem lance de jogo', pontos: p });
    }

    // 5. Trava contra "corte sem sentido": se nao tem grito/pico de voz, nao
    // tem risada, nao tem lance concreto nem historia contada com virada,
    // palavras soltas ("nunca", "carro", "?") nao podem inflar a nota sozinhas.
    const temHistoria = hist > 0 && con > 0 && totalPalavras >= 40 && ultimaFrase.terminaFirme;
    const temReacao = RISADA_JOGO.test(texto) || alto >= 1 || e.variacao >= 0.16 || lance >= 2;
    if (!temReacao && !temHistoria) {
      nota -= 12;
      motivos.push({ fator: 'Conversa solta sem acontecimento claro', pontos: -12 });
    }
  }

  // ---- o que o SOM mostra (YAMNet): risada, grito, acao, torcida, musica ----
  // A transcricao pula risada e embaralha fala com som de jogo; o som nao.
  const som = sonsDaJanela(sons, janela.inicio, janela.fim);
  if (som) {
    if (som.risada >= 0.9) {
      const p = Math.min(10, 4 + Math.round(som.risada * 2));
      nota += p;
      motivos.push({ fator: 'Risada de verdade (pelo som)', pontos: p });
    }
    if (som.grito >= 0.9) {
      const p = Math.min(10, 4 + Math.round(som.grito * 2));
      nota += p;
      motivos.push({ fator: 'Grito de verdade (pelo som)', pontos: p });
    }
    if (perfil !== 'fala' && som.acao >= 1.5) {
      const p = Math.min(8, 3 + Math.round(som.acao));
      nota += p;
      motivos.push({ fator: 'Acao de jogo no som (tiro, sirene, explosao)', pontos: p });
    }
    if (som.torcida >= 0.9) {
      nota += 5;
      motivos.push({ fator: 'Torcida ou aplauso', pontos: 5 });
    }
    if (som.susto >= 0.5) {
      nota += 3;
      motivos.push({ fator: 'Susto no som', pontos: 3 });
    }
    if (som.reacao3s) {
      nota += 5;
      motivos.push({ fator: 'Abre com reacao no som', pontos: 5 });
    }
    // Musica por cima da fala derruba o corte no TikTok (direito autoral) e cansa
    if (som.fracaoMusica >= 0.5) {
      nota -= 8;
      motivos.push({ fator: 'Musica alta por cima', pontos: -8 });
    }
  }

  // Os pesos aprendidos com o gabarito do publico entram aqui: a nota e a base
  // mais a soma de cada fator vezes o peso dele (peso 1 = como foi escrito).
  const todos = motivos.map((m) => ({ fator: m.fator, pontos: m.pontos }));
  aplicarPesos(motivos, perfil);
  nota = 15 + motivos.reduce((s, m) => s + m.pontos, 0);

  // Comprime a faixa alta em vez de cortar em 100: senao varios trechos bons
  // empatam no teto e o ranking, que e o ponto do sistema, perde o sentido.
  if (nota > 82) nota = 82 + (nota - 82) * 0.38;
  nota = Math.max(1, Math.min(99, Math.round(nota)));
  motivos.sort((a, b) => b.pontos - a.pontos);

  // Mostra os pontos fortes, mas sempre deixa a pior fraqueza aparecer -
  // e ela que explica por que um trecho bom nao pontuou mais.
  const bons = motivos.filter((m) => m.pontos > 0).slice(0, 4);
  const ruins = motivos.filter((m) => m.pontos < 0);
  const resumo = bons.concat(ruins.length ? [ruins[ruins.length - 1]] : []);

  return { nota, motivos: resumo, ritmo, energiaInfo: e, todos };
}

// ---------------------------------------------------------------- sons (YAMNet)

/**
 * Resume os sons de uma janela: quantos segundos de risada, grito, acao de
 * jogo, torcida e susto (chance acima de 50%), e quanto dela e musica alta.
 * @param {object} sons  saida do py/sons.py: { passo, risada: [], grito: [], ... }
 */
function sonsDaJanela(sons, inicio, fim) {
  if (!sons || !sons.passo || !sons.fala) return null;
  const a = Math.max(0, Math.floor(inicio / sons.passo));
  const b = Math.min(sons.fala.length, Math.ceil(fim / sons.passo));
  if (b <= a) return null;
  const seg = (k, lim) => { let n = 0; const l = sons[k] || []; for (let i = a; i < b; i++) if (l[i] >= lim) n++; return n * sons.passo; };
  let musica = 0;
  for (let i = a; i < b; i++) if ((sons.musica || [])[i] >= 0.6 && sons.fala[i] < 0.5) musica++;
  const ate3 = Math.min(b, Math.ceil((inicio + 3) / sons.passo));
  let reacao3s = false;
  for (let i = a; i < ate3; i++) if ((sons.risada || [])[i] >= 0.5 || (sons.grito || [])[i] >= 0.5) reacao3s = true;
  return {
    risada: seg('risada', 0.5), grito: seg('grito', 0.5), acao: seg('acao', 0.5),
    torcida: seg('torcida', 0.5), susto: seg('susto', 0.5),
    fracaoMusica: musica / (b - a), reacao3s,
  };
}

// ---------------------------------------------------------------- nota pelo som

/**
 * Nota dos trechos de JOGO e REACAO pelo que se ouve, testada contra o
 * gabarito do publico: os trechos "mais repetidos" do YouTube em 29 videos
 * brasileiros (GTA RP, Minecraft, react), 30/11/2026.
 *
 * O que mais acompanhou o que o publico reassiste foi o som: risada (+0,32
 * de correlacao no GTA), grito (+0,23 no react) e o volume subindo e
 * descendo (+0,30 no GTA). As palavras ("kkk" escrito, lexico de gancho)
 * ficaram perto de zero. Trocar a nota pelas palavras por essa foi de 54,8
 * pra 61,8 no gabarito (50 = sorte) e ainda caiu de 84 pra 56 os cortes com
 * defeito (frase cortada, pausa morta), entre 155.
 *
 * Cada sinal vira o percentil do trecho DENTRO do proprio video (quem grita o
 * video todo e quem fala baixo funcionam igual) e todos pesam igual - pesos
 * ajustados nos dados nao generalizaram melhor que isso. As penalidades de
 * estrutura continuam valendo inteiras.
 */
const SINAIS_DE_SOM = ['risada', 'grito', 'variacao', 'susto', 'acao', 'volpico'];
const NOME_DO_SINAL = {
  risada: 'Muita risada no trecho', grito: 'Grito / reacao forte', variacao: 'Volume sobe e desce (emocao)',
  susto: 'Susto no som', acao: 'Acao de jogo (tiro, sirene, explosao)', volpico: 'Pico de volume',
};
const ESTRUTURA = new Set([
  'Comeca no meio de uma frase', 'Termina com a frase pela metade', 'Interacao de sub / donate / recado da live',
  'Tem pausa morta no meio', 'Mistura dois momentos separados por silencio', 'Silencio longo dividindo o assunto',
]);

function notaPeloSom(candidatas, sons, energia, pesoDuracao) {
  if (!candidatas.length) return;
  const mediaEm = (l, a, b) => { let s = 0, n = 0; for (let i = a; i < b; i++) { s += (l && l[i]) || 0; n++; } return n ? s / n : 0; };
  for (const j of candidatas) {
    const ia = Math.floor(j.inicio / sons.passo), ib = Math.max(ia + 1, Math.floor(j.fim / sons.passo));
    const e = (energia || []).slice(Math.floor(j.inicio), Math.ceil(j.fim));
    const em = e.length ? e.reduce((x, y) => x + y, 0) / e.length : 0;
    j._som = {
      risada: mediaEm(sons.risada, ia, ib), grito: mediaEm(sons.grito, ia, ib),
      susto: mediaEm(sons.susto, ia, ib), acao: mediaEm(sons.acao, ia, ib),
      variacao: e.length ? Math.sqrt(e.reduce((x, y) => x + (y - em) * (y - em), 0) / e.length) : 0,
      volpico: e.length ? Math.max.apply(null, e) : 0,
    };
  }
  // percentil de cada sinal entre os trechos do proprio video
  const pct = {};
  for (const k of SINAIS_DE_SOM) pct[k] = candidatas.map((j) => j._som[k]).sort((a, b) => a - b);
  const posicao = (lista, v) => { let lo = 0, hi = lista.length; while (lo < hi) { const m = (lo + hi) >> 1; if (lista[m] < v) lo = m + 1; else hi = m; } return lo / lista.length; };
  for (const j of candidatas) {
    const motivos = [];
    let crua = 0;
    for (const k of SINAIS_DE_SOM) {
      const p = posicao(pct[k], j._som[k]);
      crua += 10 * p;
      if (p >= 0.8) motivos.push({ fator: NOME_DO_SINAL[k], pontos: Math.round(10 * p) });
    }
    const ruins = (j.todos || []).concat(j.todosMomento || []).filter((m) => ESTRUTURA.has(m.fator));
    for (const m of ruins) { crua += m.pontos; motivos.push({ fator: m.fator, pontos: m.pontos }); }
    // Duracao: o tamanho que termina bem (e o que a pessoa ensinou no editor, aprendizado.js)
    const dur = (j.todos || []).find((m) => /^(Duracao boa|Longo demais)/.test(m.fator));
    if (dur && pesoDuracao) { crua += dur.pontos * pesoDuracao; if (dur.pontos < 0) motivos.push({ fator: dur.fator, pontos: dur.pontos }); }
    const nota = Math.max(1, Math.min(99, Math.round(20 + crua)));
    motivos.sort((a, b) => b.pontos - a.pontos);
    const bons = motivos.filter((m) => m.pontos > 0).slice(0, 4);
    const piores = motivos.filter((m) => m.pontos < 0);
    j.nota = nota;
    j.notaPeloSom = true;
    j.rotulo = rotulo(nota);
    j.motivos = bons.concat(piores.length ? [piores[piores.length - 1]] : []);
    if (!j.motivos.length) j.motivos = [{ fator: 'Trecho calmo comparado com o resto do video', pontos: 0 }];
    delete j._som;
  }
}

// ---------------------------------------------------------------- pesos aprendidos

/**
 * Quanto cada fator vale de verdade, aprendido com o gabarito do publico: os
 * trechos "mais repetidos" do YouTube em videos brasileiros de cada nicho.
 * 1 = o peso escrito a mao; 0 = o fator nao ajudou a acertar; 2 = ajudou o dobro.
 * 'jogo' vale pros perfis auto e reacao; 'fala' pro perfil de conversa.
 */
const PESOS_APRENDIDOS = { jogo: {}, fala: {} };

/** Nome do fator sem a parte que muda ("Duracao boa (31s)" -> "Duracao boa"). */
function chaveDoFator(fator) {
  return String(fator).replace(/\s*\(\d+s\)/, '').replace(/^\d+ momentos/, 'N momentos').trim();
}
function pesoDoFator(fator, perfil) {
  const tabela = PESOS_APRENDIDOS[perfil === 'fala' ? 'fala' : 'jogo'];
  const p = tabela[chaveDoFator(fator)];
  return p == null ? 1 : p;
}
function aplicarPesos(motivos, perfil) {
  for (const m of motivos) m.pontos = Math.round(m.pontos * pesoDoFator(m.fator, perfil) * 10) / 10;
}
function pesar(motivos, perfil) {
  return motivos.reduce((s, m) => s + m.pontos * pesoDoFator(m.fator, perfil), 0);
}

// ---------------------------------------------------------------- momentos

// Quanto o acontecimento pesa em relacao ao que foi dito.
const PESO_DO_PERFIL = {
  fala: 0.35,      // aula, podcast, review falado: o argumento e o produto
  reacao: 1.5,     // abertura, sorteio, susto: a revelacao e o produto
  auto: 1.4,       // live de jogo: o lance (voz + imagem) pesa mais que a frase
};

/**
 * Premia a janela que contem um pico de verdade - e premia mais quando o pico
 * esta bem posicionado: com suspense antes pra criar expectativa, e com folga
 * depois pra caber a reacao. Pico logo no primeiro segundo nao funciona (a
 * pessoa nao teve tempo de se importar), e pico no fim tambem nao (ela desiste
 * antes de chegar la).
 */
function bonusDeMomento(janela, momentos, perfil) {
  const peso = PESO_DO_PERFIL[perfil] != null ? PESO_DO_PERFIL[perfil] : 1;
  if (!momentos || !momentos.length || peso === 0) return {};

  const dentro = momentos.filter((m) => m.tempo >= janela.inicio && m.tempo <= janela.fim);
  if (!dentro.length) return {};

  const dur = Math.max(1, janela.fim - janela.inicio);
  const extras = [];
  let ganho = 0;

  const principal = dentro.reduce((a, b) => (b.forca > a.forca ? b : a));
  const posicao = (principal.tempo - janela.inicio) / dur;
  const sobraDepois = janela.fim - principal.tempo;

  // forca 1.9 a 3.0 vira 8 a 18 pontos
  let base = Math.min(16, 5 + (principal.forca - 2.2) * 11);

  // Formula viral: preparacao antes e o climax no terco final (55% a 88%),
  // encerrando de 2.5s a 12s apos o pico (sem arrastar 30s de pos-lance morto).
  let penalidadeSobra = 0;
  if (posicao >= 0.55 && posicao <= 0.88 && sobraDepois >= 2.5 && sobraDepois <= 13) {
    base *= 1.45;
  } else if (posicao >= 0.38 && posicao < 0.55 && sobraDepois <= 17) {
    base *= 1.05;
  } else if (sobraDepois > 20) {
    base *= 0.35;
    penalidadeSobra = -10;
  } else if (posicao < 0.12 || sobraDepois < 1.8) {
    base *= 0.45;
  }

  ganho += base * peso + penalidadeSobra;
  extras.push({
    fator: principal.tipo === 'voz+cena' ? 'Tem o momento (voz e imagem)' : 'Tem pico de reacao',
    pontos: Math.round(base * peso),
  });
  if (penalidadeSobra < 0) {
    extras.push({ fator: 'Continua tempo demais depois do lance', pontos: penalidadeSobra });
  }

  // Suspense antes da explosao: e o que segura o dedo ate a revelacao
  if (principal.temSuspense) {
    const p = 6 * peso;
    ganho += p;
    extras.push({ fator: 'Suspense antes da revelacao', pontos: Math.round(p) });
  }

  // Mais de um pico no mesmo corte: o trecho e movimentado do inicio ao fim
  if (dentro.length >= 2) {
    const p = Math.min(7, dentro.length * 2) * peso;
    ganho += p;
    extras.push({ fator: dentro.length + ' momentos no mesmo corte', pontos: Math.round(p) });
  }

  // Mesma conta da pontuar: base + fatores com o peso aprendido. Parte da
  // nota da janela sem a compressao do topo, pra nao comprimir duas vezes.
  const todosMomento = extras.map((m) => ({ fator: m.fator, pontos: m.pontos }));
  aplicarPesos(extras, perfil);
  const crua = janela.todos ? 15 + pesar(janela.todos, perfil) : janela.nota;
  let nota = crua + extras.reduce((s, m) => s + m.pontos, 0);
  if (nota > 82) nota = 82 + (nota - 82) * 0.38;
  nota = Math.max(1, Math.min(99, Math.round(nota)));

  const motivos = (janela.motivos || []).concat(extras)
    .sort((a, b) => b.pontos - a.pontos);
  const bons = motivos.filter((m) => m.pontos > 0).slice(0, 4);
  const ruins = motivos.filter((m) => m.pontos < 0);

  return {
    nota,
    rotulo: rotulo(nota),
    motivos: bons.concat(ruins.length ? [ruins[ruins.length - 1]] : []),
    momentoEm: Math.round(principal.tempo * 10) / 10,
    todosMomento,
  };
}

/**
 * O que a pessoa escreveu que queria. Vale bastante: e o unico lugar do
 * sistema onde ela diz o que importa NAQUELE video, e nao no geral.
 */
function bonusDeIntencao(janela, intencao) {
  if (!intencao) return {};
  const r = combinarIntencao(janela.texto, intencao);
  if (!r.pontos) return {};

  let nota = janela.nota + r.pontos;
  if (nota > 82) nota = 82 + (nota - 82) * 0.38;
  nota = Math.max(1, Math.min(99, Math.round(nota)));

  const extras = r.motivos.map(function (m) {
    return { fator: "E " + m.fator, pontos: m.pontos };
  });
  const todos = (janela.motivos || []).concat(extras).sort(function (a, b) { return b.pontos - a.pontos; });
  const bons = todos.filter(function (m) { return m.pontos > 0; }).slice(0, 4);
  const ruins = todos.filter(function (m) { return m.pontos < 0; });

  return { nota: nota, rotulo: rotulo(nota), motivos: bons.concat(ruins.length ? [ruins[ruins.length - 1]] : []) };
}

// ---------------------------------------------------------------- titulo

const PARADA = new Set(['que','para','com','uma','como','mais','dos','das','por','isso','aqui','esse','essa','você','voce','então','entao','muito','tem','não','nao','sim','vai','são','sao','pra','pro','the','and','seu','sua','meu','minha','ele','ela','nos','nós','tudo','todo','toda','ser','ter','fazer','está','esta','estão','foi','era','uns','umas','quando','porque','depois','agora','gente','coisa','coisas','fica','ficar','pode','vamos','sobre','cada','onde']);

/** Escolhe a frase mais chamativa do trecho e transforma em titulo curto. */
function gerarTitulo(janela) {
  let melhor = null;
  let melhorNota = -Infinity;

  for (const f of janela.frases.slice(0, 4)) {
    const t = f.texto;
    if (t.split(/\s+/).length < 4) continue;
    let n = 0;
    n += contar(t, GANCHO_ABERTURA) * 6;
    n += contar(t, CURIOSIDADE) * 4;
    n += contar(t, RESULTADO) * 4;
    n += contar(t, PERGUNTA) * 3;
    n += contar(t, EMOCAO) * 2;
    n += (t.match(/\b\d+\b/g) || []).length * 2;
    if (ABERTURA_RUIM.test(t)) n -= 3;
    if (n > melhorNota) { melhorNota = n; melhor = t; }
  }

  let base = melhor || janela.frases[0].texto;
  base = base.replace(/^(ent[aã]o|mas|e|a[ií]|porque|da[ií]|ou seja)[,\s]+/i, '');
  base = base.replace(/[.!?…]+$/, '').trim();

  if (base.length > 68) {
    const corte = base.slice(0, 68);
    const esp = corte.lastIndexOf(' ');
    base = (esp > 40 ? corte.slice(0, esp) : corte) + '...';
  }
  return base.charAt(0).toUpperCase() + base.slice(1);
}

/** Palavras-chave do trecho, pra virar hashtag/legenda. */
function gerarTags(janela) {
  const freq = new Map();
  const tokens = janela.texto.toLowerCase().match(/[a-zà-ú]{4,}/g) || [];
  for (const t of tokens) {
    if (PARADA.has(t)) continue;
    freq.set(t, (freq.get(t) || 0) + 1);
  }
  return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map((par) => par[0]);
}

function rotulo(nota) {
  if (nota >= 82) return { texto: 'Altissimo', cor: 'otimo' };
  if (nota >= 68) return { texto: 'Alto', cor: 'bom' };
  if (nota >= 54) return { texto: 'Medio', cor: 'medio' };
  return { texto: 'Baixo', cor: 'fraco' };
}

// ---------------------------------------------------------------- principal

/**
 * @param {object} transcricao  saida do transcrever.py
 * @param {number[]} energia    RMS por segundo (0..1)
 * @param {object} opcoes       { quantidade, minDur, maxDur, momentos, perfil, intencao, evitar, trecho, sessao }
 */
function encontrarCortes(transcricao, energia, opcoes) {
  opcoes = opcoes || {};
  const quantidade = opcoes.quantidade || 8;
  const minDur = opcoes.minDur || MIN_DUR;
  const maxDur = opcoes.maxDur || MAX_DUR;
  const momentos = opcoes.momentos || [];
  const perfil = opcoes.perfil || 'auto';

  const palavras = achatarPalavras(transcricao);
  const frases = montarFrases(palavras);
  if (!frases.length) return [];

  const janelas = [];
  const jaVi = new Set();

  function registrar(i, fim) {
    const chave = i + ':' + fim;
    if (jaVi.has(chave)) return;
    jaVi.add(chave);
    const grupo = frases.slice(i, fim + 1);
    janelas.push({
      inicio: frases[i].inicio,
      fim: frases[fim].fim,
      frases: grupo,
      texto: normalizarTexto(grupo.map((f) => f.texto).join(' ')),
    });
  }

  // Todas as janelas que comecam e terminam em frase inteira
  for (let i = 0; i < frases.length; i++) {
    let fim = i;
    while (fim < frases.length) {
      const dur = frases[fim].fim - frases[i].inicio;
      if (dur > maxDur) break;
      if (dur >= minDur) registrar(i, fim);
      fim++;
    }
  }

  // Janelas ancoradas nos picos com arco viral: contexto antes (14s a 34s) e
  // fecho curto logo depois da reacao (4s a 10s), terminando em frase firme.
  for (const m of momentos.slice(0, 40)) {
    for (const antes of [12, 20, 28, 38]) {
      const alvoInicio = m.tempo - antes;
      let i = 0;
      for (let k = 0; k < frases.length; k++) {
        if (frases[k].inicio <= alvoInicio) i = k; else break;
      }
      // se a frase caiu quebrada no meio, tenta a vizinha que comeca limpa
      if (!frases[i].comecaCompleta && i + 1 < frases.length && frases[i + 1].inicio < m.tempo - 5) i++;
      for (const depois of [4.5, 8, 12]) {
        for (let fim = i; fim < frases.length; fim++) {
          const dur = frases[fim].fim - frases[i].inicio;
          if (dur > maxDur) break;
          if (dur >= minDur && frases[fim].fim >= m.tempo + depois && frases[fim].terminaFirme) {
            registrar(i, fim);
            break;
          }
        }
      }
    }
  }

  // Quem pede mais cortes de um video que ja foi cortado quer conteudo novo,
  // nao o mesmo momento de novo com outro comeco. E com um trecho marcado, so
  // vale o que cabe inteiro dentro dele.
  const candidatas = janelas.filter((j) => !bateComExistente(j, opcoes.evitar) && !foraDoTrecho(j, opcoes.trecho));
  if (!candidatas.length) return [];

  for (const j of candidatas) {
    Object.assign(j, pontuar(j, energia, perfil, opcoes.sessao, opcoes.sons, opcoes.durPreferida));
    Object.assign(j, bonusDeMomento(j, momentos, perfil));
  }
  // Quem manda e o SOM (testado contra o gabarito do publico).
  // Sem o modelo de som, fica a nota de antes.
  // Testado tambem em 6 podcasts (54,6 -> 61,8), entao vale pra conversa.
  if (!opcoes.semNotaDeSom && opcoes.sons && opcoes.sons.passo) notaPeloSom(candidatas, opcoes.sons, energia, opcoes.pesoDuracaoSom == null ? 1 : opcoes.pesoDuracaoSom);
  for (const j of candidatas) Object.assign(j, bonusDeIntencao(j, opcoes.intencao));
  candidatas.sort((a, b) => b.nota - a.nota);
  // So pro treino dos pesos: devolve todas as janelas pontuadas, antes da escolha
  if (opcoes.devolverCandidatas) return candidatas;

  // Piso de qualidade: melhor entregar 3 cortes realmente fortes do que
  // completar 8 ou 12 vagas com conversa solta, leitura de sub ou frase cortada.
  const ehSegundaLeva = !!(opcoes.evitar && opcoes.evitar.length);
  const melhorNota = candidatas[0].nota;
  // A nota pelo som e relativa ao proprio video (percentis): o piso acompanha o
  // melhor trecho dele, em vez da regua fixa da nota pelas palavras.
  const pelaRegua = candidatas[0].notaPeloSom;
  const pisoNota = ehSegundaLeva ? (pelaRegua ? 22 : 30)
    : pelaRegua ? Math.max(25, melhorNota - 32) : Math.max(40, Math.min(52, melhorNota - 28));

  // Supressao de sobreposicao: dois cortes nao podem ser quase o mesmo trecho
  const escolhidos = [];
  for (const j of candidatas) {
    // Garante ao menos 1 corte se o video tiver fala minimamente coerente (>= 24),
    // mas do 2o em diante exige bater o piso de sentido/viralidade.
    if (escolhidos.length >= 1 && j.nota < pisoNota) break;
    if (escolhidos.length === 0 && ehSegundaLeva && j.nota < 26) break;
    const conflita = escolhidos.some((e) => {
      const sobrepoe = Math.min(e.fim, j.fim) - Math.max(e.inicio, j.inicio);
      if (sobrepoe <= 0) return false;
      const menor = Math.min(e.fim - e.inicio, j.fim - j.inicio);
      return sobrepoe / menor > 0.25;
    });
    if (!conflita) escolhidos.push(j);
    if (escolhidos.length >= quantidade) break;
  }

  // Devolve na ordem em que aparecem no video
  escolhidos.sort((a, b) => a.inicio - b.inicio);

  return escolhidos.map((j, idx) => {
    const pals = j.frases.reduce((acc, f) => acc.concat(f.palavras), []);
    // Cold-open para os algoritmos: nunca deixa silencio morto no segundo 0.0
    const iniAjustado = pals.length && pals[0].inicio - j.inicio > 0.25
      ? Math.max(0, pals[0].inicio - 0.12)
      : j.inicio;
    const fimAjustado = pals.length
      ? Math.max(j.fim, pals[pals.length - 1].fim + 0.18)
      : j.fim;
    return {
      numero: idx + 1,
      inicio: Math.round(iniAjustado * 100) / 100,
      fim: Math.round(fimAjustado * 100) / 100,
      duracao: Math.round((fimAjustado - iniAjustado) * 10) / 10,
      inicioTexto: mmss(iniAjustado),
      fimTexto: mmss(fimAjustado),
      nota: j.nota,
      rotulo: rotulo(j.nota),
      titulo: gerarTitulo(j),
      tags: gerarTags(j),
      motivos: j.motivos,
      texto: j.texto,
      palavras: pals,
    };
  });
}

/**
 * Um corte exatamente no trecho que a pessoa marcou, sem procurar nada. Ele
 * ainda ganha nota e motivos: ela escolheu o trecho, mas merece saber o que
 * esperar dele (comeca no meio de uma frase? tem pausa morta?).
 *
 * @param {object} trecho  { inicio, fim }
 * @param {object} opcoes  { momentos, perfil, intencao, sessao }
 */
function corteDoTrecho(transcricao, energia, trecho, opcoes) {
  opcoes = opcoes || {};
  const inicio = trecho.inicio;
  const fim = trecho.fim;
  const perfil = opcoes.perfil || 'auto';
  const palavras = achatarPalavras(transcricao).filter((p) => p.fim > inicio && p.inicio < fim);
  const frases = montarFrases(palavras);
  const janela = { inicio, fim, frases, texto: normalizarTexto(palavras.map((p) => p.texto).join(' ')) };

  let nota = 1;
  let motivos = [{ fator: 'Ninguem fala nesse trecho', pontos: 0 }];
  if (frases.length) {
    Object.assign(janela, pontuar(janela, energia, perfil, opcoes.sessao, opcoes.sons, opcoes.durPreferida));
    Object.assign(janela, bonusDeMomento(janela, opcoes.momentos || [], perfil));
    Object.assign(janela, bonusDeIntencao(janela, opcoes.intencao));
    nota = janela.nota;
    motivos = janela.motivos;
  }

  return {
    numero: 1,
    inicio: Math.round(inicio * 100) / 100,
    fim: Math.round(fim * 100) / 100,
    duracao: Math.round((fim - inicio) * 10) / 10,
    inicioTexto: mmss(inicio),
    fimTexto: mmss(fim),
    nota: nota,
    rotulo: rotulo(nota),
    titulo: frases.length ? gerarTitulo(janela) : 'Trecho de ' + mmss(inicio) + ' a ' + mmss(fim),
    tags: frases.length ? gerarTags(janela) : [],
    motivos: motivos,
    texto: janela.texto,
    palavras: palavras,
    manual: true,
  };
}

/**
 * Por que nao deu pra tirar tantos cortes quanto a pessoa pediu.
 *
 * Cada corte precisa comecar e terminar numa frase inteira, entao o teto nao
 * e a duracao do video: e quanto dele tem alguem falando, e em que pedacos.
 * Um trailer de cinema de 3 minutos pode ter so 1 minuto de fala, picado em
 * blocos curtos separados por musica - e ai nao ha 12 cortes pra tirar.
 *
 * @returns {object} { falado, duracao, blocos, teto, tetoCurto, minCurto, maxCurto }
 */
function diagnosticarCortes(transcricao, duracaoVideo, opcoes) {
  opcoes = opcoes || {};
  const minDur = opcoes.minDur || MIN_DUR;
  const maxDur = opcoes.maxDur || MAX_DUR;
  // Com um trecho marcado, o diagnostico e so dele: e ali que a pessoa quer cortar.
  const trecho = opcoes.trecho;
  const frases = montarFrases(achatarPalavras(transcricao)).filter((f) => !foraDoTrecho(f, trecho));

  // Quanto teria de cortes se a gente empacotasse sem sobrepor nada. E o
  // maximo honesto: mais que isso so repetindo trecho.
  function empacotar(min, max) {
    const cand = [];
    for (let i = 0; i < frases.length; i++) {
      for (let fim = i; fim < frases.length; fim++) {
        const dur = frases[fim].fim - frases[i].inicio;
        if (dur > max) break;
        const c = { inicio: frases[i].inicio, fim: frases[fim].fim };
        if (dur >= min && !bateComExistente(c, opcoes.evitar)) cand.push(c);
      }
    }
    cand.sort((a, b) => a.fim - b.fim);   // termina antes = deixa mais espaco pro resto
    let ultimo = -1, n = 0;
    for (const c of cand) if (c.inicio >= ultimo) { n++; ultimo = c.fim; }
    return n;
  }

  // Blocos de fala: silencio de 8s ou mais separa um do outro.
  const blocos = [];
  let falado = 0;
  for (const f of frases) {
    const ult = blocos[blocos.length - 1];
    if (ult && f.inicio - ult.fim < 8) ult.fim = f.fim;
    else blocos.push({ inicio: f.inicio, fim: f.fim });
  }
  for (const b of blocos) falado += b.fim - b.inicio;

  const minCurto = 15, maxCurto = 30;
  return {
    falado: Math.round(falado),
    duracao: Math.round(trecho ? trecho.fim - trecho.inicio : (duracaoVideo || 0)),
    blocos: blocos.length,
    teto: empacotar(minDur, maxDur),
    tetoCurto: empacotar(minCurto, maxCurto),
    minCurto, maxCurto,
  };
}

module.exports = { PESOS_APRENDIDOS, chaveDoFator, encontrarCortes, diagnosticarCortes, corteDoTrecho, montarFrases, achatarPalavras, mmss, rotulo };
