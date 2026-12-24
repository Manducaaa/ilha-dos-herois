import { ajustes, falar, tocar } from './conforto.js';

const $ = id => document.getElementById(id);
const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
const suave = (a, b, x) => { const t = limitar((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const altura = (x, z) => {
  const s = suave(158, 130, Math.hypot(x, z));
  const morros = (Math.sin(x * .05) * Math.cos(z * .045) + Math.sin(x * .021 + z * .03)) * 1.2;
  return -3 + (6.2 + morros) * s;
};
const LIMITE = 135, CORACOES = 5, ALTURA_ONIBUS = 46;
const PORTAL = { x: 0, z: -90 };
const caminho = z => Math.sin(z * .07) * 5;
const PREMIOS = [
  ['❤️', 'Corações cheios!'], ['🛡️', 'Escudo por 10 segundos!'], ['👟', 'Super corrida!'],
  ['⚡', 'Raio triplo!'], ['🎩', 'Chapéu novo!'], ['✨', 'Poder pronto!'],
];
const PASSOS = [['🚌', 'Pule do ônibus'], ['📦', 'Pegue o lançador'], ['🤖', 'Desligue os robôs'], ['🌈', 'Entre no portal']];

export function criarJogo(THREE, eventos) {
  const renderer = new THREE.WebGLRenderer({ canvas: $('tela'), antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .92;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const cena = new THREE.Scene();
  cena.fog = new THREE.Fog(0xbfe3ee, 85, 290);
  const camera = new THREE.PerspectiveCamera(58, 1, .1, 600);
  // Mapa sempre igual: previsibilidade ajuda quem joga.
  let semente = 7;
  const sorte = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };

  // Lambert é bem mais leve que o material padrão em placas de vídeo integradas.
  const mat = (cor, { roughness, metalness, ...extra } = {}) => new THREE.MeshLambertMaterial({ color: cor, flatShading: true, ...extra });
  const luz = (cor, forca = 1.4) => mat(cor, { emissive: cor, emissiveIntensity: forca, roughness: .4 });
  function malha(geo, material, x = 0, y = 0, z = 0, pai = cena) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; pai.add(m);
    return m;
  }

  // ---------- Mundo ----------
  cena.add(new THREE.HemisphereLight(0xdff4ff, 0x6d8a58, 1.7));
  const sol = new THREE.DirectionalLight(0xffe7bd, 3);
  sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 160 });
  sol.shadow.bias = -.0006; sol.shadow.normalBias = .05;
  cena.add(sol, sol.target);

  const ceu = new THREE.Mesh(new THREE.SphereGeometry(450, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying float h; void main(){ vec3 c = mix(vec3(.80,.92,.94), vec3(.24,.56,.80), smoothstep(-.02,.55,h)); gl_FragColor = vec4(c,1.); }',
  }));
  cena.add(ceu);

  const chaoGeo = new THREE.PlaneGeometry(350, 350, 160, 160).rotateX(-Math.PI / 2);
  {
    const p = chaoGeo.attributes.position, cores = new Float32Array(p.count * 3), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = altura(x, z);
      p.setY(i, y);
      const v = sorte() * .05;
      if (y < 1.1) c.setHSL(.12, .5, .72 + v); else c.setHSL(.27 - y * .008, .42, .37 + v);
      if (Math.abs(x - caminho(z)) < 2.6 && z < 118 && z > -90) c.setHSL(.1, .4, .62 + v);
      c.toArray(cores, i * 3);
    }
    chaoGeo.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    chaoGeo.computeVertexNormals();
  }
  malha(chaoGeo, mat(0xffffff, { vertexColors: true })).castShadow = false;

  const marGeo = new THREE.PlaneGeometry(700, 700, 44, 44).rotateX(-Math.PI / 2);
  const mar = malha(marGeo, mat(0x2c9dbb, { transparent: true, opacity: .86, roughness: .25, metalness: .1 }));
  mar.castShadow = false;

  // Lugares das caixas surpresa: sempre os mesmos.
  const LOOT = [[3, 88], [-8, 66], [2, 50], [1, 30], [7.5, 14], [-5.5, -6], [-1.5, -26], [-3, -46], [8, -66], [22, 40], [-24, 20], [28, -20], [-30, -40], [52, 30], [-55, 44]];
  const obstaculos = [];
  const livre = (x, z, r) => Math.abs(x - caminho(z)) > r + 3 && Math.hypot(x - PORTAL.x, z - PORTAL.z) > 11
    && Math.hypot(x - 5, z + 68) > 13 && LOOT.every(([a, b]) => Math.hypot(x - a, z - b) > r + 3) && obstaculos.every(o => Math.hypot(x - o.x, z - o.z) > r + o.r + 1.5);
  function espalhar(qtd, r, criar) {
    for (let n = 0, t = 0; n < qtd && t < qtd * 12; t++) {
      const a = sorte() * Math.PI * 2, d = Math.sqrt(sorte()) * 124, x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (!livre(x, z, r)) continue;
      criar(x, altura(x, z), z, n++); obstaculos.push({ x, z, r });
    }
  }
  const casas = [[0xe8b04b, 0x9b4c3a], [0x79b8c9, 0x35566b], [0xdc8f7e, 0x5c4a6b], [0xa9c77a, 0x6b5139], [0xe6d6b5, 0x3f7263]];
  const TOTAL = 270, fake = new THREE.Object3D();
  const lote = (geo, material, qtd) => { const m = new THREE.InstancedMesh(geo, material, qtd); m.castShadow = m.receiveShadow = true; m.count = 0; m.frustumCulled = false; cena.add(m); return m; };
  const por = (m, x, y, z, s, giro = 0, cor) => {
    fake.position.set(x, y, z); fake.rotation.set(0, giro, 0); fake.scale.setScalar(s); fake.updateMatrix();
    m.setMatrixAt(m.count, fake.matrix); if (cor) m.setColorAt(m.count, cor); m.count++;
  };
  const tronco = lote(new THREE.CylinderGeometry(.22, .38, 3, 6).translate(0, 1.5, 0), mat(0x75513a), TOTAL);
  const copas = [0, 1, 2].map(i => lote(new THREE.ConeGeometry(2.1 - i * .5, 2.3, 7).translate(0, 3.1 + i * 1.25, 0), mat(0xffffff), TOTAL));
  const tinta = new THREE.Color();
  const pecas = [
    lote(new THREE.BoxGeometry(6, 4, 5).translate(0, 2, 0), mat(0xffffff), 20),
    lote(new THREE.ConeGeometry(5.2, 2.6, 4).rotateY(Math.PI / 4).translate(0, 5.3, 0), mat(0xffffff), 20),
    lote(new THREE.BoxGeometry(1.3, 2.4, .2).translate(0, 1.4, 2.5), mat(0x5a3d2b), 20),
    lote(new THREE.BoxGeometry(1, 1, .2).translate(-1.9, 2.3, 2.5), luz(0xffe6a3, .5), 20),
    lote(new THREE.BoxGeometry(1, 1, .2).translate(1.9, 2.3, 2.5), luz(0xffe6a3, .5), 20),
  ];
  espalhar(20, 4.4, (x, y, z, n) => {
    const giro = Math.floor(sorte() * 4) * Math.PI / 2;
    pecas.forEach((m, i) => por(m, x, y - .3, z, 1, giro, i < 2 ? tinta.setHex(casas[n % 5][i]) : undefined));
  });
  espalhar(TOTAL, .8, (x, y, z) => {
    const s = .8 + sorte() * .7, g = sorte() * 6; tinta.setHSL(.29 + sorte() * .09, .45, .3 + sorte() * .1);
    por(tronco, x, y - .2, z, s, g); copas.forEach(c => por(c, x, y - .2, z, s, g, tinta));
  });
  const pedras = lote(new THREE.DodecahedronGeometry(1), mat(0x8c969b), 70);
  espalhar(70, 1.1, (x, y, z) => por(pedras, x, y + .2, z, .7 + sorte() * .6, sorte() * 6));
  const grama = lote(new THREE.ConeGeometry(.09, .55, 3).translate(0, .25, 0), mat(0x7fae4d), 4200);
  grama.castShadow = false;
  for (let i = 0; i < 4200; i++) {
    const a = sorte() * 6.283, d = Math.sqrt(sorte()) * 130, x = Math.cos(a) * d, z = Math.sin(a) * d, y = altura(x, z);
    if (y > 1.2 && Math.abs(x - caminho(z)) > 3) por(grama, x, y - .05, z, .7 + sorte() * .8, a);
  }
  const nuvens = [];
  for (let i = 0; i < 12; i++) {
    const g = new THREE.Group();
    for (let j = 0; j < 4; j++) malha(new THREE.IcosahedronGeometry(4 + sorte() * 3, 1), mat(0xffffff, { fog: false }), j * 5 - 8, sorte() * 2, sorte() * 4, g).castShadow = false;
    g.position.set(sorte() * 340 - 170, 72 + sorte() * 20, sorte() * 340 - 170); cena.add(g); nuvens.push(g);
  }

  // ---------- Objetos da missão ----------
  const caixa = new THREE.Group(); cena.add(caixa);

  // Ônibus voador: passa por cima da ilha, sempre no mesmo caminho.
  const onibus = new THREE.Group(); cena.add(onibus);
  malha(new THREE.BoxGeometry(3.4, 3, 10), mat(0xf2b632), 0, 0, 0, onibus);
  malha(new THREE.BoxGeometry(3.5, 1.1, 8.6), luz(0xbfeaf7, .35), 0, .5, 0, onibus);
  malha(new THREE.BoxGeometry(2.9, 1.3, .2), luz(0xbfeaf7, .35), 0, .5, 5, onibus);
  malha(new THREE.BoxGeometry(3.55, .35, 10.1), mat(0xe2673a), 0, -.6, 0, onibus);
  malha(new THREE.BoxGeometry(15, .3, 2.6), mat(0x3f8fd0), 0, .9, .5, onibus);
  malha(new THREE.BoxGeometry(5, .25, 1.4), mat(0x3f8fd0), 0, 1.7, -4.4, onibus);
  for (const x of [-1.7, 1.7]) for (const z of [-3, 3]) malha(new THREE.CylinderGeometry(.7, .7, .5, 12).rotateZ(Math.PI / 2), mat(0x2b3440), x, -1.6, z, onibus);
  const helices = [-5, 5].map(x => malha(new THREE.BoxGeometry(2.6, .25, .12), mat(0xe8edf0), x, .9, 2, onibus));
  for (const z of [4.95]) for (const x of [-1.1, 1.1]) malha(new THREE.SphereGeometry(.28, 10, 8), luz(0xfff3c4, .8), x, -.6, z + .1, onibus);

  function criarLoot(x, z) {
    const g = new THREE.Group(), tampa = new THREE.Group(); cena.add(g);
    g.position.set(x, altura(x, z), z); g.scale.setScalar(1.25);
    malha(new THREE.BoxGeometry(1.7, .9, 1.2), mat(0x7a4fc0), 0, .45, 0, g);
    malha(new THREE.BoxGeometry(.3, .92, 1.24), mat(0xffcf4d), 0, .45, 0, g);
    tampa.position.set(0, .9, -.6); g.add(tampa);
    malha(new THREE.BoxGeometry(1.85, .42, 1.35), mat(0x9a70e0), 0, .2, .6, tampa);
    malha(new THREE.BoxGeometry(.32, .45, 1.39), mat(0xffcf4d), 0, .2, .6, tampa);
    malha(new THREE.OctahedronGeometry(.24), luz(0xffd75e, .9), 0, .1, 1.32, tampa);
    const estrela = malha(new THREE.OctahedronGeometry(.32), luz(0xffd75e, .9), 0, 2.2, 0, g);
    return { g, tampa, estrela, x, z, aberta: 0 };
  }
  malha(new THREE.BoxGeometry(1.7, 1.1, 1.2), mat(0x2f5f93), 0, .55, 0, caixa);
  malha(new THREE.BoxGeometry(1.8, .2, 1.3), luz(0x6fd9ff, .8), 0, 1.15, 0, caixa);

  const portal = new THREE.Group(); cena.add(portal);
  portal.position.set(PORTAL.x, altura(PORTAL.x, PORTAL.z), PORTAL.z);
  malha(new THREE.CylinderGeometry(6, 6.6, .8, 20), mat(0xb9c4c9), 0, 0, 0, portal);
  [0xe85d5d, 0xf2a541, 0xf5dc5a, 0x5dbb72, 0x4a90d9, 0x8b6fc9].forEach((c, i) => malha(new THREE.TorusGeometry(4.4 - i * .32, .17, 8, 40, Math.PI), luz(c, .5), 0, .4, 0, portal));
  const veu = new THREE.Mesh(new THREE.CircleGeometry(2.6, 32, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0xe9fbff, transparent: true, opacity: .75, side: THREE.DoubleSide }));
  veu.position.y = .4; portal.add(veu);

  const farol = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, 50, 16, 1, true).translate(0, 25, 0), new THREE.MeshBasicMaterial({ color: 0x4fc9f5, transparent: true, opacity: .38, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  cena.add(farol);
  const muro = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 26, 72, 1, true), new THREE.MeshBasicMaterial({ color: 0x9a7be0, transparent: true, opacity: .24, depthWrite: false, side: THREE.DoubleSide }));
  muro.position.set(PORTAL.x, 8, PORTAL.z); cena.add(muro);

  // ---------- Herói ----------
  const heroi = new THREE.Group(); cena.add(heroi);
  let partes = {};
  function vestir(h) {
    heroi.clear();
    const roupa = mat(h.cor), claro = mat(h.cor2), pele = mat(0xb9805a, { flatShading: false }), escuro = mat(0x2b3440);
    const corpo = new THREE.Group(); heroi.add(corpo);
    malha(new THREE.CapsuleGeometry(.36, .5, 4, 10), roupa, 0, 1.22, 0, corpo);
    malha(new THREE.BoxGeometry(.5, .16, .12), claro, 0, 1.38, .32, corpo);
    malha(new THREE.SphereGeometry(.34, 18, 14), pele, 0, 2.02, 0, corpo);
    malha(new THREE.SphereGeometry(.38, 18, 10, 0, 6.283, 0, 1.45), roupa, 0, 2.07, -.02, corpo);
    for (const s of [-1, 1]) malha(new THREE.SphereGeometry(.055, 8, 8), escuro, s * .13, 2, .315, corpo);
    const enfeite = new THREE.Group(); corpo.add(enfeite);
    if (h.id === 'faisca') malha(new THREE.ConeGeometry(.14, .6, 6), claro, 0, 2.62, -.02, enfeite);
    if (h.id === 'onda') malha(new THREE.TorusGeometry(.38, .07, 8, 20).rotateX(Math.PI / 2), claro, 0, 2.17, -.02, enfeite);
    if (h.id === 'brisa') for (const s of [-1, 1]) malha(new THREE.ConeGeometry(.12, .55, 5), claro, s * .32, 2.45, -.05, enfeite).rotation.z = -s * .6;
    const capa = malha(new THREE.BoxGeometry(.72, 1.1, .05).translate(0, -.55, 0), claro, 0, 1.68, -.38, corpo);
    capa.rotation.x = .15;
    const membro = (x, y, comp, m) => { const g = new THREE.Group(); g.position.set(x, y, 0); corpo.add(g); malha(new THREE.CapsuleGeometry(.12, comp, 3, 8), m, 0, -comp / 2 - .05, 0, g); return g; };
    const be = membro(.47, 1.55, .5, roupa), bd = membro(-.47, 1.55, .5, roupa), pe = membro(.18, .82, .55, escuro), pd = membro(-.18, .82, .55, escuro);
    const lancador = new THREE.Group(); lancador.position.set(0, -.68, .1); bd.add(lancador);
    malha(new THREE.BoxGeometry(.2, .75, .24), mat(0xe8edf0), 0, -.1, 0, lancador);
    malha(new THREE.SphereGeometry(.14, 10, 8), luz(0x6fd9ff), 0, -.5, 0, lancador);
    lancador.visible = false;
    const para = new THREE.Group(); para.position.y = 5.2; heroi.add(para);
    malha(new THREE.SphereGeometry(2.6, 14, 6, 0, 6.283, 0, 1.2), mat(h.cor2, { side: THREE.DoubleSide }), 0, -1, 0, para);
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      para.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a * 1.7, 0, b * 1.7), new THREE.Vector3(a * .3, -3.5, 0)]), new THREE.LineBasicMaterial({ color: 0x33424d })));
    }
    para.visible = false;
    const escudo = new THREE.Mesh(new THREE.SphereGeometry(1.6, 20, 14), new THREE.MeshBasicMaterial({ color: 0x8fe0f0, transparent: true, opacity: .28, depthWrite: false }));
    escudo.position.y = 1.2; escudo.visible = false; heroi.add(escudo);
    partes = { enfeite, corpo, capa, be, bd, pe, pd, lancador, para, escudo };
  }

  // ---------- Robôs, raios, estrelas ----------
  function criarRobo(x, z, vida) {
    const g = new THREE.Group(); cena.add(g);
    malha(new THREE.SphereGeometry(.85, 12, 9), mat(0xd7dee2, { metalness: .3, roughness: .4 }), 0, 1.7, 0, g);
    malha(new THREE.TorusGeometry(.88, .12, 6, 18).rotateX(Math.PI / 2), mat(0x6b5b8c), 0, 1.7, 0, g);
    const olho = malha(new THREE.SphereGeometry(.34, 12, 10), luz(0x54c7ec, .9), 0, 1.85, .62, g);
    malha(new THREE.CylinderGeometry(.04, .04, .6, 5), mat(0x55616b), 0, 2.8, 0, g);
    malha(new THREE.SphereGeometry(.12, 8, 6), luz(0xf2a541, .7), 0, 3.12, 0, g);
    malha(new THREE.ConeGeometry(.4, .6, 8).rotateX(Math.PI), mat(0x55616b), 0, .7, 0, g);
    const barra = malha(new THREE.BoxGeometry(1.5, .16, .05), new THREE.MeshBasicMaterial({ color: 0x3bb273 }), 0, 3.6, 0, g);
    barra.castShadow = false;
    g.position.set(x, altura(x, z), z);
    return { g, olho, barra, vida, max: vida, casa: { x, z }, fase: sorte() * 6, espera: 1.2 + sorte() };
  }
  const geoRaio = new THREE.SphereGeometry(.2, 10, 8), matRaio = luz(0x6fd9ff, 1.8), matBola = luz(0xf2a541, 1);
  const geoEstrela = new THREE.OctahedronGeometry(.22), matEstrela = luz(0xffd75e, .8);
  const chapeus = [
    g => { malha(new THREE.CylinderGeometry(.55, .55, .07, 16), mat(0x2b3440), 0, 2.38, -.02, g); malha(new THREE.CylinderGeometry(.34, .34, .6, 16), mat(0x2b3440), 0, 2.7, -.02, g); malha(new THREE.CylinderGeometry(.35, .35, .12, 16), mat(0xe85d5d), 0, 2.5, -.02, g); },
    g => { malha(new THREE.CylinderGeometry(.4, .34, .3, 8, 1, true), mat(0xffcf4d, { side: THREE.DoubleSide, metalness: .4, roughness: .35 }), 0, 2.5, -.02, g); for (let i = 0; i < 8; i++) malha(new THREE.ConeGeometry(.09, .26, 4), mat(0xffcf4d), Math.cos(i * .785) * .38, 2.75, Math.sin(i * .785) * .38 - .02, g); },
    g => { malha(new THREE.ConeGeometry(.36, .85, 12), mat(0x4a90d9), 0, 2.8, -.02, g); malha(new THREE.SphereGeometry(.13, 10, 8), luz(0xffd75e, .6), 0, 3.25, -.02, g); },
  ];
  function porChapeu() {
    if (partes.chapeu) partes.corpo.remove(partes.chapeu);
    if (partes.enfeite) partes.enfeite.visible = false;
    partes.chapeu = new THREE.Group(); partes.corpo.add(partes.chapeu);
    chapeus[e.chapeu++ % chapeus.length](partes.chapeu);
  }
  const geoCoracao = (() => { const s = new THREE.Shape(); s.moveTo(0, -.5); s.bezierCurveTo(-1, .2, -.5, .9, 0, .4); s.bezierCurveTo(.5, .9, 1, .2, 0, -.5); return new THREE.ExtrudeGeometry(s, { depth: .22, bevelEnabled: false }).translate(0, 0, -.11); })();
  const onda = new THREE.Mesh(new THREE.TorusGeometry(1, .06, 6, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffc857, transparent: true, opacity: .8 }));
  onda.visible = false; cena.add(onda);

  // ---------- Estado e HUD ----------
  let estado = 'menu', e = null, tempo = 0, guia = false, angulo = 0, elev = .34, giroLivre = 0;
  const teclas = new Set(), manche = { x: 0, y: 0 };
  let lancando = false, avisoT = 0;

  function avisar(txt, voz = true) { $('aviso').textContent = txt; $('aviso').classList.add('ver'); avisoT = 4; if (voz) falar(txt); }
  function desenharVida() {
    $('vida').textContent = '❤️'.repeat(e.vida) + '🤍'.repeat(CORACOES - e.vida);
    $('vida').setAttribute('aria-label', `${e.vida} de ${CORACOES} corações`);
  }
  function desenharMissao(voz = true) {
    const [icone, txt] = PASSOS[e.passo];
    $('missao-icone').textContent = icone + ' ';
    $('missao-texto').textContent = e.passo === 2 ? `${txt}: ${e.desligados} de ${e.modo.robos}` : txt;
    $('passos').innerHTML = PASSOS.map((p, i) => `<li class="${i < e.passo ? 'feito' : i === e.passo ? 'atual' : ''}">${i < e.passo ? '✓' : p[0]}</li>`).join('');
    if (voz) falar(txt);
  }
  function passo(n) { e.passo = n; desenharMissao(); $('b-lancar').disabled = n < 2; }
  function limparCena() { if (e) for (const o of [...e.robos, ...e.raios, ...e.estrelas, ...e.coracoes, ...e.loot]) cena.remove(o.g); }
  const rotulo = (id, txt) => { const s = $(id).lastChild; if (s.textContent !== txt) s.textContent = txt; };
  function mudarGuia(v) { guia = v; $('b-guia').setAttribute('aria-pressed', v); }

  function comecar(h, modo) {
    limparCena(); vestir(h); semente = 99;
    e = { h, modo, passo: 0, vida: CORACOES, robos: [], raios: [], estrelas: [], coracoes: [], desligados: 0, recarga: 0, poder: 0, efeito: 0, protegido: 0, zonaT: 0, foraT: 0, avisouZona: false, cair: 0, ondaT: 0,
      noOnibus: true, pulo: 0, vy: 0, correndo: false, festa: 0, corrida: 0, triplo: 0, chapeu: 0, abertas: 0, loot: LOOT.map(([x, z]) => criarLoot(x, z)) };
    onibus.position.set(caminho(118), ALTURA_ONIBUS, 118); onibus.rotation.set(0, Math.PI, 0); onibus.visible = true;
    heroi.position.copy(onibus.position).y += 1.5;
    $('b-correr').setAttribute('aria-pressed', false);
    heroi.rotation.set(0, Math.PI, 0);
    angulo = Math.PI; elev = .34; giroLivre = 0; mudarGuia(false); lancando = false; teclas.clear();
    for (let i = 0; i < modo.robos; i++) {
      const a = i * 2.4, d = 14 + (i / modo.robos) * 48;
      const x = Math.cos(a) * d, z = -22 + Math.sin(a) * d * .9;
      const f = Math.min(1, 118 / Math.hypot(x, z));
      e.robos.push(criarRobo(x * f, z * f, modo.vidaRobo));
    }
    for (let i = 0; i < 9; i++) {
      const z = 48 - i * 15, x = caminho(z) + (i % 2 ? 2 : -2);
      const g = malha(geoCoracao, luz(0xe85d75, .5), x, altura(x, z) + 1.2, z); e.coracoes.push({ g });
    }
    caixa.visible = false; farol.visible = false; muro.visible = modo.zona > 0;
    $('hud').hidden = false; estado = 'jogando';
    desenharVida(); passo(0); avisar('Aperte Pular quando quiser!', false); posicionarCamera(1);
    document.activeElement?.blur();
  }

  const alvoMissao = () => {
    if (e.passo === 1) return caixa.position;
    if (e.passo === 2) return maisPerto()?.g.position || portal.position;
    return e.passo === 3 ? portal.position : null;
  };
  function maisPerto(raio = Infinity) {
    let melhor = null, d = raio;
    for (const r of e.robos) { const k = r.g.position.distanceTo(heroi.position); if (k < d) { d = k; melhor = r; } }
    return melhor;
  }
  function lancar() {
    if (e.passo < 2 || e.recarga > 0) return;
    e.recarga = .45;
    const alvo = maisPerto(26), de = heroi.position.clone().setY(heroi.position.y + 1.5);
    const dir = new THREE.Vector3(Math.sin(heroi.rotation.y), 0, Math.cos(heroi.rotation.y));
    if (alvo) { dir.copy(alvo.g.position).setY(alvo.g.position.y + 1.7).sub(de).normalize(); heroi.rotation.y = Math.atan2(dir.x, dir.z); }
    for (const giro of e.triplo > 0 ? [0, -.16, .16] : [0]) {
      const v = dir.clone().applyAxisAngle(heroi.up, giro);
      e.raios.push({ g: malha(geoRaio, matRaio, de.x + v.x, de.y, de.z + v.z), v: v.multiplyScalar(34), vida: 1, amigo: true, dano: giro ? 1 : e.triplo > 0 ? 2 : 1 });
    }
    tocar('lancar');
  }
  function pular() {
    if (e.noOnibus) {
      e.noOnibus = false; e.cair = heroi.position.y - altura(heroi.position.x, heroi.position.z);
      partes.para.visible = true; tocar('pulo'); avisar('Você pulou! Olha o paraquedas.');
    } else if (!e.cair && !e.pulo) { e.vy = 8.5; e.pulo = .01; tocar('pulo'); }
  }
  function correr() { e.correndo = !e.correndo; $('b-correr').setAttribute('aria-pressed', e.correndo); }
  function festejar() { if (!e.noOnibus && !e.cair && !e.festa) { e.festa = 2.5; tocar('item'); soltarEstrelas(heroi.position, 2.4); } }
  function soltarEstrelas(p, alto) {
    if (ajustes.menosMovimento) return;
    for (let i = 0; i < 10; i++) {
      const a = i * .628;
      e.estrelas.push({ g: malha(geoEstrela, matEstrela, p.x, p.y + alto, p.z), v: new THREE.Vector3(Math.cos(a) * 3, 4 + (i % 3), Math.sin(a) * 3), vida: 1.3 });
    }
  }
  function pousar() {
    const p = heroi.position;
    partes.para.visible = false;
    // O lançador aparece num lugar livre, logo à frente, na direção do portal.
    let x = p.x, z = p.z;
    for (let i = 0; i < 40; i++) {
      const d = 12 + i * .5, a = Math.atan2(PORTAL.x - p.x, PORTAL.z - p.z) + (i % 2 ? 1 : -1) * i * .06;
      x = p.x + Math.sin(a) * d; z = p.z + Math.cos(a) * d;
      if (Math.hypot(x, z) < LIMITE - 5 && obstaculos.every(o => Math.hypot(x - o.x, z - o.z) > o.r + 2)) break;
    }
    caixa.position.set(x, altura(x, z), z); caixa.visible = true; passo(1);
  }
  function abrirLoot(l) {
    l.aberta = .01; l.estrela.visible = false; e.abertas++; tocar('caixa'); soltarEstrelas(l.g.position, 1.5);
    // Todo prêmio é bom, e o sorteio pula o que não ajudaria agora.
    const bons = [0, 1, 2, 3, 4, 5].filter(i => !(i === 0 && e.vida === CORACOES) && !(i === 5 && !e.poder) && !(i === 1 && !e.modo.ataque));
    const i = bons[Math.floor(Math.random() * bons.length)];
    if (i === 0) { e.vida = CORACOES; desenharVida(); }
    if (i === 1) e.protegido = 10;
    if (i === 2) e.corrida = 10;
    if (i === 3) e.triplo = 15;
    if (i === 4) porChapeu();
    if (i === 5) e.poder = 0;
    avisar(`🎁 ${PREMIOS[i][0]} ${PREMIOS[i][1]}`, false); falar('Caixa surpresa. ' + PREMIOS[i][1]);
  }
  function usarPoder() {
    if (e.poder > 0 || e.passo < 1) return;
    e.poder = 12; tocar('poder');
    if (e.h.id === 'faisca') {
      e.ondaT = .8;
      for (const r of [...e.robos]) if (e.passo === 2 && r.g.position.distanceTo(heroi.position) < 13) atingir(r, 2);
      avisar('Onda de faíscas!');
    } else if (e.h.id === 'onda') { e.vida = Math.min(CORACOES, e.vida + 2); e.efeito = 5; e.protegido = 5; desenharVida(); avisar('Escudo ligado!'); }
    else { e.efeito = 6; avisar('Vento rápido!'); }
  }
  function atingir(r, dano) {
    r.vida -= dano;
    r.barra.scale.x = Math.max(.01, r.vida / r.max);
    if (r.vida > 0) return;
    e.robos.splice(e.robos.indexOf(r), 1); cena.remove(r.g); tocar('robo'); e.desligados++;
    soltarEstrelas(r.g.position, 1.7);
    if (e.robos.length) { desenharMissao(false); avisar(`Robô desligado! Faltam ${e.robos.length}.`); }
    else { passo(3); avisar('Todos desligados! Vá para o arco-íris.'); }
  }
  function machucar(txt) {
    if (e.protegido > 0) return;
    e.vida--; e.protegido = 2.5; tocar('dano');
    if (e.vida > 0) avisar(txt);
    else {
      e.vida = CORACOES; e.protegido = 6; e.zonaT = Math.max(0, e.zonaT - 60); mudarGuia(false);
      // Volta um pouco pelo caminho, sempre dentro do círculo.
      const z = Math.min(100, heroi.position.z + 18, e.modo.zona ? PORTAL.z + raioZona() - 8 : 100), p = { x: caminho(z), z };
      heroi.position.set(p.x, altura(p.x, p.z), p.z);
      for (const r of e.raios) cena.remove(r.g); e.raios = [];
      avisar('Hora de descansar. Seus corações voltaram. Continue!');
    }
    desenharVida();
  }
  const raioZona = () => 230 - 192 * Math.min(1, e.zonaT / e.modo.zona);

  // ---------- Atualização ----------
  function atualizar(dt) {
    const p = heroi.position;
    for (const k of ['recarga', 'poder', 'efeito', 'protegido', 'festa', 'corrida', 'triplo']) e[k] = Math.max(0, e[k] - dt);
    if (onibus.visible) {
      onibus.position.z -= 11 * dt; onibus.position.x = caminho(onibus.position.z) * .6;
      if (!ajustes.menosMovimento) for (const h of helices) h.rotation.z += dt * 9;
      // Depois do pulo, o ônibus continua dando voltas no céu.
      if (onibus.position.z < -210) onibus.position.z = 210;
    }
    if (e.noOnibus) {
      p.copy(onibus.position).y += 1.5; heroi.rotation.y = Math.PI;
      if (p.z < 45) pular();
    } else if (e.cair > 0) {
      e.cair = Math.max(0, e.cair - dt * 8);
      if (e.cair === 0) pousar();
    }
    if (e.pulo > 0) { e.vy -= 20 * dt; e.pulo = Math.max(0, e.pulo + e.vy * dt); }
    // Movimento
    let mx = manche.x + (teclas.has('KeyD') || teclas.has('ArrowRight') ? 1 : 0) - (teclas.has('KeyA') || teclas.has('ArrowLeft') ? 1 : 0);
    let my = manche.y + (teclas.has('KeyW') || teclas.has('ArrowUp') ? 1 : 0) - (teclas.has('KeyS') || teclas.has('ArrowDown') ? 1 : 0);
    const forca = Math.min(1, Math.hypot(mx, my));
    if (forca > .15) mudarGuia(false);
    let dx = Math.sin(angulo) * my - Math.cos(angulo) * mx, dz = Math.cos(angulo) * my + Math.sin(angulo) * mx, vel = forca;
    const alvo = alvoMissao();
    if (guia && alvo) {
      dx = alvo.x - p.x; dz = alvo.z - p.z;
      vel = Math.hypot(dx, dz) > (e.passo === 2 ? 12 : .5) ? .9 : 0;
    }
    if (forca > .15) e.festa = 0;
    const n = Math.hypot(dx, dz), andando = vel > .1 && n > .01 && !e.noOnibus;
    if (andando) {
      const v = vel * 7.5 * Math.min(2.1, (e.correndo ? 1.4 : 1) * (e.corrida > 0 ? 1.5 : 1) * (e.h.id === 'brisa' && e.efeito > 0 ? 1.7 : 1)) * dt;
      dx /= n; dz /= n; p.x += dx * v; p.z += dz * v;
      const dif = Math.atan2(Math.sin(Math.atan2(dx, dz) - heroi.rotation.y), Math.cos(Math.atan2(dx, dz) - heroi.rotation.y));
      heroi.rotation.y += dif * Math.min(1, dt * 10);
      // A câmera volta devagar para trás do herói quando ninguém está girando.
      giroLivre = Math.max(0, giroLivre - dt);
      if (!giroLivre && (guia || my > .3)) angulo += Math.atan2(Math.sin(heroi.rotation.y - angulo), Math.cos(heroi.rotation.y - angulo)) * Math.min(1, dt * (guia ? 1.3 : .7));
    }
    // No alto não há árvore nem casa para bater.
    if (e.cair < 7 && !e.noOnibus) for (const o of obstaculos) {
      const ox = p.x - o.x, oz = p.z - o.z, d = Math.hypot(ox, oz), min = o.r + .5;
      if (d < min && d > 0) {
        p.x = o.x + ox / d * min; p.z = o.z + oz / d * min;
        if (guia) { p.x += -oz / d * 6 * dt; p.z += ox / d * 6 * dt; }
      }
    }
    const centro = Math.hypot(p.x, p.z);
    if (centro > LIMITE) { p.x *= LIMITE / centro; p.z *= LIMITE / centro; }
    if (!e.noOnibus) p.y = altura(p.x, p.z) + e.cair + e.pulo;

    // Animação do herói
    const calmo = ajustes.menosMovimento ? .4 : 1, balanco = andando && !e.cair && !e.pulo ? Math.sin(tempo * 11) * .75 * calmo : 0;
    partes.pe.rotation.x = balanco; partes.pd.rotation.x = -balanco; partes.be.rotation.x = -balanco * .8;
    partes.bd.rotation.x = partes.lancador.visible ? -1.45 : balanco * .8;
    if (e.cair) partes.be.rotation.x = partes.bd.rotation.x = -2.8;
    if (e.pulo) { partes.pe.rotation.x = -.7; partes.pd.rotation.x = .5; }
    if (e.festa) {
      partes.be.rotation.x = partes.bd.rotation.x = -2.7 + Math.sin(tempo * 8) * .3 * calmo;
      if (!ajustes.menosMovimento) partes.corpo.rotation.y = (2.5 - e.festa) / 2.5 * Math.PI * 2;
    } else partes.corpo.rotation.y = 0;
    partes.capa.rotation.x = .15 + (andando ? .5 : 0) * calmo;
    partes.corpo.position.y = Math.abs(balanco) * .1;
    partes.escudo.visible = e.protegido > 0 && !e.cair;

    // Itens
    if (e.passo === 1 && Math.hypot(p.x - caixa.position.x, p.z - caixa.position.z) < 2.4) {
      caixa.visible = false; partes.lancador.visible = true; tocar('item'); passo(2); avisar('Você pegou o lançador! Aperte Lançar.');
    }
    if (e.passo > 0) for (const l of e.loot) {
      if (l.aberta) { l.aberta = Math.min(1, l.aberta + dt * 2.5); l.tampa.rotation.x = -1.9 * l.aberta; } else {
        if (!ajustes.menosMovimento) l.estrela.rotation.y += dt * 1.5;
        if (Math.hypot(p.x - l.x, p.z - l.z) < 2.8) abrirLoot(l);
      }
    }
    for (const c of [...e.coracoes]) {
      if (!ajustes.menosMovimento) c.g.rotation.y += dt * 1.2;
      if (e.vida < CORACOES && Math.hypot(p.x - c.g.position.x, p.z - c.g.position.z) < 1.6) {
        e.vida++; desenharVida(); cena.remove(c.g); e.coracoes.splice(e.coracoes.indexOf(c), 1); tocar('item'); avisar('Mais um coração!');
      }
    }
    // Robôs
    const zona = e.modo.zona && e.passo >= 2;
    for (const r of e.robos) {
      const g = r.g; r.fase += dt;
      const dist = Math.hypot(p.x - g.position.x, p.z - g.position.z), perto = dist < 20;
      if (perto) g.rotation.y = Math.atan2(p.x - g.position.x, p.z - g.position.z);
      else {
        const zx = g.position.x - PORTAL.x, zz = g.position.z - PORTAL.z, zd = Math.hypot(zx, zz);
        if (zona && zd > raioZona() - 5) { r.casa.x -= zx / zd * dt * 3; r.casa.z -= zz / zd * dt * 3; }
        g.position.x += (r.casa.x + Math.cos(r.fase * .4) * 3 - g.position.x) * dt * .6;
        g.position.z += (r.casa.z + Math.sin(r.fase * .4) * 3 - g.position.z) * dt * .6;
      }
      g.position.y = altura(g.position.x, g.position.z) + (ajustes.menosMovimento ? .2 : .2 + Math.sin(r.fase * 2) * .15);
      r.barra.quaternion.copy(g.quaternion).invert().multiply(camera.quaternion);
      if (e.modo.ataque && e.passo === 2 && dist < 20) {
        r.espera -= dt;
        // O olho cresce antes do ataque, para avisar sem piscar.
        r.olho.scale.setScalar(1 + limitar(1 - r.espera, 0, 1) * .8);
        if (r.espera <= 0) {
          r.espera = e.modo.ataque;
          const de = g.position.clone().setY(g.position.y + 1.8), v = p.clone().setY(p.y + 1.2).sub(de).normalize();
          e.raios.push({ g: malha(geoRaio, matBola, de.x + v.x, de.y, de.z + v.z), v: v.multiplyScalar(9), vida: 2.6, amigo: false });
          e.raios.at(-1).g.scale.setScalar(1.7);
        }
      }
    }
    // Raios
    for (const r of [...e.raios]) {
      r.g.position.addScaledVector(r.v, dt); r.vida -= dt;
      let fim = r.vida <= 0;
      if (r.amigo) {
        const a = e.robos.find(k => Math.hypot(k.g.position.x - r.g.position.x, k.g.position.y + 1.7 - r.g.position.y, k.g.position.z - r.g.position.z) < 1.3);
        if (a) { atingir(a, r.dano); fim = true; }
      } else if (Math.hypot(p.x - r.g.position.x, p.y + 1.2 - r.g.position.y, p.z - r.g.position.z) < .9) { fim = true; machucar('Cuidado! Ande para o lado.'); }
      if (fim) { cena.remove(r.g); const i = e.raios.indexOf(r); if (i >= 0) e.raios.splice(i, 1); }
    }
    for (const s of [...e.estrelas]) {
      s.v.y -= 9 * dt; s.g.position.addScaledVector(s.v, dt); s.vida -= dt; s.g.scale.setScalar(Math.max(.01, s.vida));
      if (s.vida <= 0) { cena.remove(s.g); e.estrelas.splice(e.estrelas.indexOf(s), 1); }
    }
    if (e.passo === 2 && (lancando || teclas.has('KeyF') || teclas.has('Enter') || (ajustes.autoLancar && maisPerto(17)))) lancar();
    // Zona segura
    if (zona) {
      e.zonaT += dt;
      const r = raioZona(); muro.scale.set(r, 1, r);
      if (Math.hypot(p.x - PORTAL.x, p.z - PORTAL.z) > r) {
        if (!e.avisouZona) { avisar('Volte para dentro do círculo roxo.'); e.avisouZona = true; }
        e.foraT += dt; if (e.foraT > 6) { e.foraT = 0; machucar('Fora do círculo. Siga a seta!'); }
      } else { e.foraT = 0; e.avisouZona = false; }
    } else if (e.modo.zona) muro.scale.set(230, 1, 230);
    // Onda do poder
    e.ondaT = Math.max(0, e.ondaT - dt); onda.visible = e.ondaT > 0;
    if (onda.visible) { onda.position.set(p.x, p.y + 1, p.z); onda.scale.setScalar(1 + (.8 - e.ondaT) * 15); }
    // Seta, farol e botões
    const a = alvoMissao();
    farol.visible = Boolean(a); $('bussola').hidden = !a;
    if (a) {
      farol.position.set(a.x, altura(a.x, a.z) + (e.passo === 2 ? 4 : 0), a.z);
      const ax = a.x - p.x, az = a.z - p.z, frente = ax * Math.sin(angulo) + az * Math.cos(angulo), lado = -ax * Math.cos(angulo) + az * Math.sin(angulo);
      $('seta').style.transform = `rotate(${Math.atan2(lado, frente)}rad)`;
      $('distancia').textContent = `${Math.round(Math.hypot(ax, az))} metros`;
    }
    const b = $('b-poder'); b.disabled = e.poder > 0 || e.passo < 1;
    rotulo('b-poder', e.poder > 0 ? `Espere ${Math.ceil(e.poder)}` : 'Poder');
    $('b-guia').disabled = e.passo < 1; $('b-festa').disabled = e.passo < 1;
    $('b-pular').classList.toggle('chamar', e.noOnibus);
    if (e.passo === 3 && Math.hypot(p.x - PORTAL.x, p.z - PORTAL.z) < 3) {
      estado = 'fim'; $('hud').hidden = true; tocar('vitoria');
      eventos.vitoria(`${e.h.nome} desligou ${e.desligados} robôs, abriu ${e.abertas} caixas surpresa e chegou ao portal. Parabéns!`);
    }
    if (avisoT > 0 && (avisoT -= dt) <= 0) $('aviso').classList.remove('ver');
  }

  let lento = false;
  const olhar = new THREE.Vector3(), destino = new THREE.Vector3();
  function posicionarCamera(k) {
    const p = heroi.position, d = e.noOnibus ? 17 : e.cair > 6 ? 13 : 8.5;
    destino.set(p.x - Math.sin(angulo) * d * Math.cos(elev), p.y + 1.8 + Math.sin(elev) * d, p.z - Math.cos(angulo) * d * Math.cos(elev));
    destino.y = Math.max(destino.y, altura(destino.x, destino.z) + .8);
    camera.position.lerp(destino, k); olhar.set(p.x, p.y + 1.9, p.z); camera.lookAt(olhar);
  }
  function vitrine(h) {
    limparCena(); e = null; estado = 'menu'; vestir(h);
    $('hud').hidden = true; farol.visible = muro.visible = onda.visible = false; caixa.visible = false;
    heroi.position.set(0, altura(0, -76), -76); heroi.rotation.set(0, 0, 0);
    onibus.position.set(-14, 17, -98); onibus.rotation.set(0, .9, 0); onibus.visible = true;
    camera.position.set(9, altura(9, -62) + 4.5, -62); camera.lookAt(0, altura(0, -76) + 2.2, -80);
  }

  // Avança o jogo em passos curtos, para nada atravessar nada quando o aparelho trava.
  function avancar(seg) {
    for (let r = Math.min(seg, .1); r > .0001 && estado === 'jogando'; r -= .034) {
      const dt = Math.min(r, .034) * ajustes.velocidade / 100; tempo += dt; atualizar(dt);
    }
  }
  function desenhar(dt) {
    if (estado === 'jogando') posicionarCamera(Math.min(1, dt * 9));
    if (!ajustes.menosMovimento && estado !== 'pausa') {
      const p = marGeo.attributes.position, t = performance.now() * .0007;
      for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * .11 + t) * .18 + Math.cos(p.getZ(i) * .13 + t) * .18);
      p.needsUpdate = true;
      for (const n of nuvens) { n.position.x += dt * .8; if (n.position.x > 190) n.position.x = -190; }
    }
    const sombras = ajustes.sombras && !lento;
    if (renderer.shadowMap.enabled !== sombras) { renderer.shadowMap.enabled = sol.castShadow = sombras; cena.traverse(o => { if (o.material) o.material.needsUpdate = true; }); }
    sol.target.position.copy(heroi.position); sol.position.copy(heroi.position).add({ x: 38, y: 62, z: 30 });
    ceu.position.copy(camera.position);
    renderer.render(cena, camera);
  }
  let antes = performance.now(), nitidez = 1, soma = 0, quadros = 0;
  renderer.setAnimationLoop(agora => { const real = (agora - antes) / 1000, dt = Math.min(.1, real); antes = agora; medir(real); avancar(dt); desenhar(dt); });
  // Aparelho lento: baixa a nitidez aos poucos para o jogo continuar fluido.
  // Se ainda não bastar, tira as sombras até a página ser recarregada.
  function medir(dt) {
    // Mais de 1 segundo entre quadros é aba escondida, não lentidão.
    if (estado !== 'jogando' || dt > 1) return;
    soma += dt; quadros++;
    if (soma < 3) return;
    // 30 quadros pode ser só economia de bateria do navegador; abaixo disso é lentidão.
    if (quadros / soma < 25) {
      if (nitidez > .7) { nitidez = Math.max(.7, Math.min(nitidez, devicePixelRatio) - .25); tamanho(); } else lento = true;
    }
    soma = quadros = 0;
  }
  function tamanho() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, nitidez)); renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  }
  addEventListener('resize', tamanho); tamanho();

  // ---------- Controles ----------
  const jogando = () => estado === 'jogando';
  addEventListener('keydown', ev => {
    if (!jogando()) return;
    // Espaço e Enter continuam acionando um botão que esteja com foco.
    if ((ev.code === 'Space' || ev.code === 'Enter') && ev.target.tagName === 'BUTTON') return;
    if (ev.code === 'Space' || ev.code.startsWith('Arrow')) ev.preventDefault();
    teclas.add(ev.code);
    if (ev.repeat) return;
    if (ev.code === 'Space') pular();
    if (ev.code === 'KeyR' || ev.code.startsWith('Shift')) correr();
    if (ev.code === 'KeyT') festejar();
    if (ev.code === 'KeyE') usarPoder();
    if (ev.code === 'KeyG') mudarGuia(!guia);
  });
  addEventListener('keyup', ev => teclas.delete(ev.code));
  addEventListener('blur', () => { teclas.clear(); lancando = false; });

  let dedo = null;
  $('tela').addEventListener('pointerdown', ev => { if (jogando()) { dedo = { id: ev.pointerId, x: ev.clientX, y: ev.clientY }; $('tela').setPointerCapture(ev.pointerId); } });
  $('tela').addEventListener('pointermove', ev => {
    if (dedo?.id !== ev.pointerId) return;
    angulo -= (ev.clientX - dedo.x) * .005; elev = limitar(elev + (ev.clientY - dedo.y) * .003, .05, 1.1);
    dedo.x = ev.clientX; dedo.y = ev.clientY; giroLivre = 2;
  });
  for (const t of ['pointerup', 'pointercancel']) $('tela').addEventListener(t, () => { dedo = null; });

  const joy = $('joystick'); let joyId = null;
  const moverJoy = ev => {
    const r = joy.getBoundingClientRect(), m = r.width / 2;
    let x = (ev.clientX - r.left - m) / m, y = (ev.clientY - r.top - m) / m; const n = Math.max(1, Math.hypot(x, y));
    x /= n; y /= n; manche.x = x; manche.y = -y; $('pino').style.transform = `translate(${x * m * .6}px,${y * m * .6}px)`;
  };
  const soltarJoy = () => { joyId = null; manche.x = manche.y = 0; $('pino').style.transform = ''; };
  joy.addEventListener('pointerdown', ev => { joyId = ev.pointerId; joy.setPointerCapture(joyId); moverJoy(ev); });
  joy.addEventListener('pointermove', ev => { if (ev.pointerId === joyId) moverJoy(ev); });
  for (const t of ['pointerup', 'pointercancel']) joy.addEventListener(t, soltarJoy);

  const bl = $('b-lancar');
  bl.addEventListener('pointerdown', () => { lancando = true; });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) bl.addEventListener(t, () => { lancando = false; });
  bl.addEventListener('click', () => { if (jogando()) lancar(); });
  // Depois de um toque ou clique, o foco volta ao jogo e o Espaço continua pulando.
  $('acoes').addEventListener('click', ev => { if (ev.detail) ev.target.closest('button')?.blur(); });
  $('b-pular').onclick = () => { if (jogando()) pular(); };
  $('b-correr').onclick = () => { if (jogando()) correr(); };
  $('b-festa').onclick = () => { if (jogando()) festejar(); };
  $('b-poder').onclick = () => { if (jogando()) usarPoder(); };
  $('b-guia').onclick = () => mudarGuia(!guia);

  return {

    comecar, vitrine, sair: vitrine, jogando,
    pausar(v) { if (e) { estado = v ? 'pausa' : 'jogando'; teclas.clear(); lancando = false; soltarJoy(); $('hud').hidden = v; } },
    // Usado nos testes: avança o tempo e informa a situação.
    avancar, situacao: () => ({ estado, passo: e?.passo, vida: e?.vida, abertas: e?.abertas, y: heroi.position.y, robos: e?.robos.length, x: heroi.position.x, z: heroi.position.z, chamadas: renderer.info.render.calls }),
  };
}
