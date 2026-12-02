'use strict';
/**
 * Escuta o video e marca risada, grito, torcida, susto, acao de jogo (tiro,
 * sirene, explosao) e musica, a cada 0,48 s. Roda o py/sons.py com o YAMNet
 * (Google, 521 tipos de som) em ONNX, no onnxruntime que ja vem no programa.
 *
 * O modelo (~15 MB) baixa sozinho na primeira vez, igual aos modelos do
 * Whisper, e e conferido pelo SHA-256 antes de usar. Qualquer falha aqui so
 * desliga os sons: o Motor Local continua funcionando sem eles.
 */

const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const MODELOS = process.env.MODELOS_DIR || path.join(RAIZ, 'modelos');
const PASTA = path.join(MODELOS, 'yamnet');
const ONNX = path.join(PASTA, 'yamnet.onnx');
// Modelo publicado pela Qualcomm AI Hub (licenca MIT) a partir do YAMNet do Google
const URL_MODELO = 'https://qaihub-public-assets.s3.us-west-2.amazonaws.com/qai-hub-models/models/yamnet/releases/v0.67.0/yamnet-onnx-float.zip';
const SHA256_ZIP = 'd98487ee0b33a51cf33f93ca1514338db10b4fed70293ad373f058ffd3698cbf';

let baixando = null;

function modeloPronto() {
  return fs.existsSync(ONNX) && fs.existsSync(path.join(PASTA, 'yamnet.data'));
}

/** Baixa e confere o modelo uma vez so. Devolve true se ficou pronto. */
function garantirModelo() {
  if (modeloPronto()) return Promise.resolve(true);
  if (baixando) return baixando;
  baixando = (async () => {
    try {
      fs.mkdirSync(PASTA, { recursive: true });
      const r = await fetch(URL_MODELO, { signal: AbortSignal.timeout(120000) });
      if (!r.ok) return false;
      const buf = Buffer.from(await r.arrayBuffer());
      const hash = require('crypto').createHash('sha256').update(buf).digest('hex');
      if (hash !== SHA256_ZIP) return false;
      const zip = path.join(PASTA, 'baixado.zip');
      const aberto = path.join(PASTA, 'aberto');
      fs.writeFileSync(zip, buf);
      fs.mkdirSync(aberto, { recursive: true });
      // tar do Windows 10+ abre .zip
      const tar = process.platform === 'win32'
        ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe')
        : 'tar';
      const t = spawnSync(tar, ['-xf', zip, '-C', aberto], { windowsHide: true });
      if (t.status !== 0) return false;
      const dentro = path.join(aberto, 'yamnet-onnx-float', 'yamnet_onnx');
      fs.copyFileSync(path.join(dentro, 'yamnet.data'), path.join(PASTA, 'yamnet.data'));
      fs.copyFileSync(path.join(dentro, 'yamnet.onnx'), ONNX);
      try { fs.rmSync(aberto, { recursive: true, force: true }); fs.unlinkSync(zip); } catch (_) { }
      return modeloPronto();
    } catch (_) {
      return false;
    } finally {
      baixando = null;
    }
  })();
  return baixando;
}

/**
 * Sons do .wav inteiro, guardados em <destino> pra proxima vez.
 * @returns {Promise<object|null>} { passo, risada: [], grito: [], ... } ou null
 */
async function medir(python, wav, destino, aoProgredir) {
  try {
    if (fs.existsSync(destino)) return JSON.parse(fs.readFileSync(destino, 'utf8'));
    if (!(await garantirModelo())) return null;
    await new Promise((resolve, reject) => {
      const p = spawn(python, [path.join(RAIZ, 'py', 'sons.py'), wav, destino, ONNX], {
        windowsHide: true,
        env: Object.assign({}, process.env, { PYTHONIOENCODING: 'utf-8' }),
      });
      p.stdout.setEncoding('utf8');
      p.stdout.on('data', (d) => {
        const m = String(d).match(/PROGRESSO (\d+)/g);
        if (m && aoProgredir) aoProgredir(Number(m[m.length - 1].split(' ')[1]) / 100);
      });
      p.on('error', reject);
      p.on('close', (code) => (code === 0 ? resolve() : reject(new Error('sons ' + code))));
    });
    return JSON.parse(fs.readFileSync(destino, 'utf8'));
  } catch (_) {
    try { fs.unlinkSync(destino); } catch (_2) { }
    return null;
  }
}

module.exports = { medir, garantirModelo, modeloPronto };
