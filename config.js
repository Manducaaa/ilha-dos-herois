// CONFIGURAÇÃO DO TRAJE DOURADO (o jogo em si é grátis)
// Tudo neste arquivo fica PÚBLICO no site. Nunca coloque senha ou token aqui.
// Enquanto a chave Pix e o link do cartão estiverem vazios, o traje fica liberado para teste.
window.CONFIG = {
  pix: {
    chave: '',            // sua chave Pix (telefone no formato +5511999999999)
    nome: '',             // nome de quem recebe (até 25 letras)
    cidade: '',           // cidade de quem recebe (até 15 letras)
    valor: 5.00           // preço em reais
  },

  // Link de pagamento criado no site do provedor (Mercado Pago, PagBank, Stripe...).
  // O cartão é digitado lá, nunca dentro do jogo.
  linkCartao: '',

  // Código que você envia para quem pagou. Vazio = o botão "Já paguei" libera o traje na confiança.
  // Atenção: quem entende de programação consegue ver este código no site.
  codigoAcesso: '',

  // Contato para a pessoa enviar o comprovante e pedir o código.
  contato: ''
};
