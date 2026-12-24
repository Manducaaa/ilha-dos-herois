// Compra opcional do traje dourado. Um site estático não consegue confirmar pagamento sozinho:
// para liberar automaticamente é preciso um servidor ligado ao provedor de pagamento.
const campo = (id, v) => id + String(v.length).padStart(2, '0') + v;
const limpar = (s, n) => s.normalize('NFD').replace(/[^\x20-\x7e]/g, '').slice(0, n);

export function crc16(txt) {
  let c = 0xffff;
  for (const ch of txt) {
    c ^= ch.charCodeAt(0) << 8;
    for (let i = 0; i < 8; i++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff;
  }
  return c.toString(16).toUpperCase().padStart(4, '0');
}

export function codigoPix({ chave, nome, cidade, valor }) {
  const base = campo('00', '01')
    + campo('26', campo('00', 'br.gov.bcb.pix') + campo('01', chave.trim()))
    + campo('52', '0000') + campo('53', '986')
    + (valor > 0 ? campo('54', Number(valor).toFixed(2)) : '')
    + campo('58', 'BR') + campo('59', limpar(nome, 25)) + campo('60', limpar(cidade, 15))
    + campo('62', campo('05', '***')) + '6304';
  return base + crc16(base);
}

function criar(tag, props, ...filhos) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...filhos);
  return e;
}

export function montarPagamento(alvo, entrar) {
  const c = window.CONFIG || {}, pix = c.pix || {};
  const temPix = Boolean(pix.chave && pix.nome && pix.cidade);
  const linkOk = /^https:\/\//.test(c.linkCartao || '');

  if (!temPix && !linkOk) {
    alvo.append(
      criar('p', { className: 'nota', textContent: '🔧 Modo de teste: o Pix ainda não foi configurado. O traje está liberado.' }),
      criar('button', { className: 'principal', textContent: '⭐ Usar o traje', onclick: entrar }));
    return;
  }
  if (localStorage.getItem('ilha-traje') === 'sim') {
    alvo.append(criar('button', { className: 'principal', textContent: '⭐ Usar o traje', onclick: entrar }));
    return;
  }

  const preco = Number(pix.valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  alvo.append(criar('p', { className: 'chamada', textContent: `O preço é ${preco}. Peça ajuda a uma pessoa de confiança para pagar.` }));

  if (temPix) {
    const codigo = codigoPix(pix);
    const qr = criar('div', { id: 'qr' });
    qr.setAttribute('role', 'img');
    qr.setAttribute('aria-label', 'QR Code do Pix');
    const area = criar('textarea', { id: 'pix-codigo', readOnly: true, value: codigo });
    area.setAttribute('aria-label', 'Código Pix copia e cola');
    const copiar = criar('button', { className: 'principal', textContent: '📋 Copiar código Pix' });
    copiar.onclick = async () => {
      try { await navigator.clipboard.writeText(codigo); copiar.textContent = '✅ Código copiado'; }
      catch { area.select(); copiar.textContent = 'Selecionado. Agora copie.'; }
    };
    alvo.append(qr, copiar, area);
    import('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm').then(m => {
      const q = m.default(0, 'M');
      q.addData(codigo); q.make();
      qr.innerHTML = q.createSvgTag({ cellSize: 4, margin: 8, scalable: true });
    }).catch(() => qr.remove());
  }
  if (linkOk) alvo.append(criar('a', { className: 'secundario', href: c.linkCartao, target: '_blank', rel: 'noopener noreferrer', textContent: '💳 Pagar com cartão no site seguro' }));

  const liberar = () => { localStorage.setItem('ilha-traje', 'sim'); entrar(); };
  if (c.codigoAcesso) {
    const entrada = criar('input', { id: 'codigo', autocomplete: 'off' });
    const erro = criar('p', { hidden: true, textContent: 'Esse código não funcionou. Confira as letras e tente de novo.' });
    erro.setAttribute('role', 'alert');
    const form = criar('form', { className: 'cartao' }, criar('label', { htmlFor: 'codigo', textContent: 'Já pagou? Digite o código que você recebeu:' }), entrada, erro, criar('button', { className: 'secundario', textContent: 'Usar o código' }));
    form.style.padding = '0';
    form.onsubmit = e => {
      e.preventDefault();
      if (entrada.value.trim().toUpperCase() === c.codigoAcesso.trim().toUpperCase()) liberar(); else erro.hidden = false;
    };
    if (c.contato) alvo.append(criar('p', { textContent: `Envie o comprovante para ${c.contato} e receba o código.` }));
    alvo.append(form);
  } else alvo.append(criar('button', { className: 'secundario', textContent: '✅ Já paguei', onclick: liberar }));
}
