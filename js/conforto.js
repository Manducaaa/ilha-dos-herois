// Ajustes de acessibilidade, voz e som.
const reduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const padrao = { voz: false, musica: 15, efeitos: 35, velocidade: 100, autoLancar: false, poucosBotoes: false, menosMovimento: reduzido, coresSuaves: false, letraGrande: false, sombras: true };
let salvo = {};
try { salvo = JSON.parse(localStorage.getItem('ilha-ajustes-2')) || {}; } catch { /* usa o padrão */ }
export const ajustes = { ...padrao, ...salvo };

const itens = [
  ['voz', 'Voz que lê as missões', 'Uma voz fala o que fazer'],
  ['musica', 'Volume da música', '', 0, 100],
  ['efeitos', 'Volume dos sons do jogo', '', 0, 100],
  ['velocidade', 'Velocidade do jogo', 'Para a esquerda fica mais devagar', 50, 100],
  ['autoLancar', 'Lançar sozinho', 'O herói lança quando um robô está perto'],
  ['poucosBotoes', 'Poucos botões', 'Esconde os botões Correr e Festa'],
  ['menosMovimento', 'Menos movimento', 'Tira balanços e brilhos que se mexem'],
  ['coresSuaves', 'Cores suaves', 'As cores ficam mais fracas'],
  ['letraGrande', 'Letra grande', 'Os textos ficam maiores'],
  ['sombras', 'Sombras', 'Desligue se o jogo ficar lento'],
];

export function aplicar() {
  const c = document.documentElement.classList;
  c.toggle('letra-grande', ajustes.letraGrande);
  c.toggle('cores-suaves', ajustes.coresSuaves);
  c.toggle('poucos-botoes', ajustes.poucosBotoes);
  c.toggle('menos-movimento', ajustes.menosMovimento);
  if (!ajustes.voz && 'speechSynthesis' in window) speechSynthesis.cancel();
  if (som) som.musica.gain.value = ajustes.musica / 100 * .16;
}

export function montarAjustes(alvo) {
  for (const [id, nome, ajuda, min, max] of itens) {
    const l = document.createElement('label'); l.className = 'ajuste';
    const t = document.createElement('span'); t.textContent = nome;
    if (ajuda) { const s = document.createElement('small'); s.textContent = ajuda; t.append(s); }
    const i = document.createElement('input');
    if (max) { i.type = 'range'; i.min = min; i.max = max; i.step = 5; i.value = ajustes[id]; } else { i.type = 'checkbox'; i.checked = ajustes[id]; }
    i.oninput = () => {
      ajustes[id] = max ? Number(i.value) : i.checked;
      localStorage.setItem('ilha-ajustes-2', JSON.stringify(ajustes));
      aplicar();
      if (id === 'voz' && i.checked) falar('A voz está ligada.');
    };
    if (id === 'efeitos') i.onchange = () => tocar('item');
    l.append(t, i); alvo.append(l);
  }
}

export function falar(txt) {
  if (!ajustes.voz || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const f = new SpeechSynthesisUtterance(txt);
  f.lang = 'pt-BR'; f.rate = .88;
  speechSynthesis.speak(f);
}

let som = null;
export function ligarSom() {
  if (som) { som.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const ctx = new AC(), musica = ctx.createGain();
  musica.connect(ctx.destination);
  som = { ctx, musica };
  aplicar();
  const acordes = [[220, 277.2, 329.6], [196, 246.9, 293.7], [174.6, 220, 261.6], [196, 246.9, 329.6]];
  let n = 0;
  const acorde = () => {
    if (ctx.state !== 'running' || !ajustes.musica) return;
    for (const f of acordes[n % 4]) nota(f, 7.5, musica, .5, 2.5);
    n++;
  };
  acorde(); setInterval(acorde, 6000);
}
function nota(freq, dur, destino, vol, ataque = .03, atraso = 0) {
  const { ctx } = som, t = ctx.currentTime + atraso, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + ataque); g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(g).connect(destino); o.start(t); o.stop(t + dur + .05);
}
const sons = { lancar: [440], pulo: [330, 494], caixa: [523, 659, 784], item: [523, 659], robo: [392, 523, 659], dano: [196], poder: [330, 440, 554], vitoria: [523, 659, 784, 1047] };
export function tocar(nome) {
  if (!som || !ajustes.efeitos) return;
  sons[nome].forEach((f, i) => nota(f, .28, som.ctx.destination, ajustes.efeitos / 100 * (nome === 'lancar' ? .07 : .16), .03, i * .12));
}
