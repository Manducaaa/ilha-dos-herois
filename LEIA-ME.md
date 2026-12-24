# Ilha dos Heróis

Jogo 3D de aventura que roda no navegador, sem instalação.

## Colocar no GitHub Pages

1. Em github.com, crie um repositório público.
2. Clique em **Add file > Upload files** e arraste `index.html`, `estilo.css`, `config.js` e a pasta `js`.
3. Clique em **Commit changes**.
4. Abra **Settings > Pages**, escolha **Deploy from a branch**, depois **main** e **/ (root)**, e salve.

O endereço do jogo aparece nessa mesma página depois de alguns minutos.

## Pagamento

O jogo é grátis. Só o traje dourado, que muda a cor do herói, é pago. Preencha `config.js`; com os campos vazios, o traje fica liberado (modo de teste).

- **Pix:** o jogo gera o QR Code e o copia e cola. O site não consegue confirmar o pagamento sozinho.
- **Cartão:** use um link de pagamento de um provedor. O jogo nunca pede dados de cartão.
- **Código de acesso:** você confere o Pix e envia o código. É uma trava simples, que pode ser burlada.

Para liberar automaticamente só quem pagou, é preciso um servidor que receba a confirmação do provedor.
As regras do GitHub Pages restringem sites voltados a vendas e proíbem coletar dados de cartão. Confira antes de cobrar.

## Acessibilidade

- Frases curtas, com ícones, e voz que lê as missões (opcional)
- Mira automática, lançamento automático e botão "Me guia"
- Volumes separados, velocidade ajustável, menos movimento, cores suaves e letra grande
- Mapa sempre igual, passos visíveis, pausa a qualquer hora e cantinho calmo
- Sem sangue, sem tela piscando e sem perder o progresso

Estas escolhas ainda precisam ser testadas com pessoas autistas e com síndrome de Down.
