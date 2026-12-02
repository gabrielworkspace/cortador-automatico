"""
Escuta o audio inteiro e marca, a cada 0,48 s, a chance de ter risada, grito,
torcida/aplauso, susto (gasp), sirene/tiro/explosao (acao de jogo) e musica.

Usa o YAMNet (Google, 521 tipos de som, treinado no AudioSet do YouTube) na
versao ONNX publicada pela Qualcomm (licenca MIT). Roda no onnxruntime que ja
vem com o programa: nao precisa de internet nem de placa de video.

A transcricao erra em live de jogo (som do jogo por cima da voz). A risada e o
grito, nao: aparecem no som mesmo quando a fala sai embaralhada.

Uso: python sons.py <audio.wav 16kHz mono> <saida.json> <modelo.onnx>
Saida: {"passo": 0.48, "risada": [...], "grito": [...], "torcida": [...],
        "susto": [...], "acao": [...], "musica": [...], "fala": [...]}
"""
import json
import sys
import wave

import numpy as np

TAXA = 16000
JANELA = 400        # 25 ms
SALTO = 160         # 10 ms
FFT = 512
MELS = 64
PATCH = 96          # 0,96 s
PASSO_PATCH = 48    # 0,48 s

GRUPOS = {
    "fala": [0],
    "grito": [6, 8, 9, 10, 11],          # Shout, Whoop, Yell, Children shouting, Screaming
    "risada": [13, 14, 15, 16, 17, 18],  # Laughter, Baby laughter, Giggle, Snicker, Belly laugh, Chuckle
    "susto": [39],                       # Gasp
    "torcida": [61, 62, 64],             # Cheering, Applause, Crowd
    "acao": [317, 318, 319, 390, 420, 421],  # sirenes, explosao, tiro
    "musica": [132],                     # Music
}


def ler_wav(caminho):
    with wave.open(caminho, "rb") as w:
        if w.getframerate() != TAXA or w.getnchannels() != 1 or w.getsampwidth() != 2:
            raise ValueError("preciso de wav 16 kHz mono 16 bits")
        dados = w.readframes(w.getnframes())
    return np.frombuffer(dados, dtype=np.int16).astype(np.float32) / 32768.0


def hz_para_mel(f):
    return 1127.0 * np.log1p(np.asarray(f, dtype=np.float64) / 700.0)


def matriz_mel():
    """Igual ao tf.signal.linear_to_mel_weight_matrix (o que o YAMNet usa)."""
    bins = FFT // 2 + 1
    freqs = np.linspace(0.0, TAXA / 2.0, bins)[1:]
    mel_bins = hz_para_mel(freqs)
    bordas = np.linspace(hz_para_mel(125.0), hz_para_mel(7500.0), MELS + 2)
    baixo, centro, alto = bordas[:-2], bordas[1:-1], bordas[2:]
    sobe = (mel_bins[:, None] - baixo[None, :]) / (centro - baixo)[None, :]
    desce = (alto[None, :] - mel_bins[:, None]) / (alto - centro)[None, :]
    pesos = np.maximum(0.0, np.minimum(sobe, desce))
    return np.vstack([np.zeros((1, MELS)), pesos]).astype(np.float32)


def log_mel(sinal):
    if len(sinal) < JANELA:
        sinal = np.pad(sinal, (0, JANELA - len(sinal)))
    n = 1 + (len(sinal) - JANELA) // SALTO
    hann = (0.5 - 0.5 * np.cos(2 * np.pi * np.arange(JANELA) / JANELA)).astype(np.float32)
    mel = matriz_mel()
    saida = np.empty((n, MELS), dtype=np.float32)
    bloco = 4096  # em pedacos, pra nao estourar memoria em live de horas
    for i in range(0, n, bloco):
        idx = np.arange(i, min(n, i + bloco))[:, None] * SALTO + np.arange(JANELA)[None, :]
        quadros = sinal[idx] * hann
        espectro = np.abs(np.fft.rfft(quadros, n=FFT)).astype(np.float32)
        saida[i:i + len(idx)] = np.log(espectro @ mel + 0.001)
    return saida


def main():
    wav, destino, modelo = sys.argv[1], sys.argv[2], sys.argv[3]
    import onnxruntime as ort
    opcoes = ort.SessionOptions()
    opcoes.intra_op_num_threads = 2
    sessao = ort.InferenceSession(modelo, opcoes, providers=["CPUExecutionProvider"])
    entrada = sessao.get_inputs()[0].name

    feats = log_mel(ler_wav(wav))
    res = {k: [] for k in GRUPOS}
    total = max(1, (len(feats) - PATCH) // PASSO_PATCH + 1)
    for p in range(total):
        patch = feats[p * PASSO_PATCH: p * PASSO_PATCH + PATCH]
        if len(patch) < PATCH:
            patch = np.pad(patch, ((0, PATCH - len(patch)), (0, 0)), constant_values=np.log(0.001))
        # o modelo devolve logits: a sigmoide vira chance de 0 a 1
        notas = sessao.run(None, {entrada: patch[None, None, :, :]})[0][0]
        for k, idx in GRUPOS.items():
            res[k].append(round(float(1.0 / (1.0 + np.exp(-notas[idx].max()))), 3))
        if p % 500 == 0:
            print("PROGRESSO %d" % int(p * 100 / total), flush=True)

    res["passo"] = PASSO_PATCH * SALTO / TAXA
    with open(destino, "w", encoding="utf-8") as f:
        json.dump(res, f)
    print("PROGRESSO 100", flush=True)


if __name__ == "__main__":
    main()
