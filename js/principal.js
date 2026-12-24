import { montarPagamento } from './pagamento.js';
import { montarAjustes, aplicar, falar, ligarSom } from './conforto.js';

const $ = id => document.getElementById(id);
const HEROIS = [
  { id: 'faisca', nome: 'Faísca', icone: '🔥', desc: 'Onda que desliga robôs', cor: 0xe2673a, cor2: 0xffc857 },
  { id: 'onda', nome: 'Onda', icone: '💧', desc: 'Cura e escudo', cor: 0x2f7fd0, cor2: 0x8fe0f0 },
  { id: 'brisa', nome: 'Brisa', icone: '🍃', desc: 'Corre bem rápido', cor: 0x3a9d5d, cor2: 0xd9f0a0 },
];
const MODOS = [
  { id: 'calmo', nome: 'Calmo', icone: '🌤️', desc: 'Os robôs não atacam', robos: 6, vidaRobo: 3, ataque: 0, zona: 0 },
  { id: 'aventura', nome: 'Aventura', icone: '🗺️', desc: 'Os robôs atacam devagar', robos: 12, vidaRobo: 5, ataque: 3.6, zona: 300 },
  { id: 'desafio', nome: 'Desafio', icone: '🏆', desc: 'Mais robôs, mais rápido', robos: 20, vidaRobo: 7, ataque: 2, zona: 200 },
];
let dourado = false, heroi = HEROIS[0], modo = MODOS[0], jogo = null;
const pilha = [];
const vestido = () => dourado ? { ...heroi, cor: 0xd9a016, cor2: 0xfff0ae } : heroi;

function mostrar(id, empilhar = true) {
  const atual = document.querySelector('.cartao[id^="t-"]:not([hidden])');
  if (atual && empilhar) pilha.push(atual.id);
  document.querySelectorAll('.cartao[id^="t-"]').forEach(s => { s.hidden = s.id !== id; });
  $('telas').classList.toggle('vazio', !id);
  $('telas').scrollTop = 0;
  if (!id) { pilha.length = 0; return; }
  const titulo = $(id).querySelector('h1,h2');
  titulo.tabIndex = -1; titulo.focus();
  falar(titulo.textContent);
}
document.querySelectorAll('[data-ir]').forEach(b => { b.onclick = () => mostrar(b.dataset.ir); });
document.querySelectorAll('[data-voltar]').forEach(b => { b.onclick = () => mostrar(pilha.pop() || 't-heroi', false); });

function opcoes(alvo, lista, escolher) {
  lista.forEach((o, i) => {
    const b = document.createElement('button');
    b.className = 'opcao'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', i === 0);
    b.innerHTML = `<span aria-hidden="true">${o.icone}</span><b>${o.nome}</b>${o.desc}`;
    b.onclick = () => {
      alvo.querySelectorAll('.opcao').forEach(x => x.setAttribute('aria-checked', x === b));
      escolher(o); falar(`${o.nome}. ${o.desc}.`);
    };
    alvo.append(b);
  });
}
opcoes($('herois'), HEROIS, o => { heroi = o; jogo?.vitrine(vestido()); });
opcoes($('modos'), MODOS, o => { modo = o; });
montarAjustes($('lista-ajustes'));
aplicar();

function pausar() { if (jogo?.jogando()) { jogo.pausar(true); mostrar('t-pausa', false); } }
function continuar() { mostrar(null); jogo.pausar(false); }
function comecar() { ligarSom(); mostrar(null); jogo.comecar(vestido(), modo); }
$('b-comecar').onclick = $('b-denovo').onclick = comecar;
$('b-pausa').onclick = pausar;
$('b-continuar').onclick = continuar;
$('b-sair').onclick = $('b-inicio').onclick = () => { jogo.sair(vestido()); pilha.length = 0; mostrar('t-heroi', false); };
addEventListener('keydown', e => {
  if (e.repeat || (e.code !== 'Escape' && e.code !== 'KeyP')) return;
  if (jogo?.jogando()) pausar(); else if (!$('t-pausa').hidden) continuar();
});
document.addEventListener('visibilitychange', () => { if (document.hidden) pausar(); });

function erro(txt) { $('erro-texto').textContent = txt; mostrar('t-erro', false); }
try {
  const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
  const { criarJogo } = await import('./jogo.js');
  try {
    jogo = criarJogo(THREE, {
      vitoria(texto) { $('resumo').textContent = texto; mostrar('t-vitoria', false); falar('Você conseguiu! ' + texto); },
    });
    jogo.vitrine(heroi);
    montarPagamento($('pagamento'), () => { dourado = true; jogo.vitrine(vestido()); pilha.length = 0; mostrar('t-heroi', false); });
    $('b-entrar').disabled = false;
    $('b-entrar').onclick = () => { ligarSom(); pilha.length = 0; mostrar('t-heroi', false); };
    window.ilha = jogo;
  } catch (e) { console.error(e); erro('Este aparelho não conseguiu abrir o 3D. Tente em outro navegador.'); }
} catch (e) { console.error(e); erro('Não deu para baixar o jogo. Confira a internet.'); }
