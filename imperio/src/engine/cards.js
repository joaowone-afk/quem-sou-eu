// Cartas. `effect.type` é interpretado por applyCard() no motor.
const c = (title, text, effect) => ({ title, text, effect });
const gain = (amount) => ({ type: 'dinheiro', amount });
const pay = (amount) => ({ type: 'dinheiro', amount: -amount });

export const CARDS = {
  sorte: [
    c('Loteria!', 'Você ganhou na loteria! Receba R$ 5.000.', gain(5000)),
    c('Herança', 'Uma tia distante lembrou de você. Receba R$ 4.000.', gain(4000)),
    c('Investidor anjo', 'Sua empresa recebeu um grande investimento! Receba R$ 3.000.', gain(3000)),
    c('Restituição', 'A malha fina errou a seu favor. Receba R$ 1.500.', gain(1500)),
    c('Aniversário', 'É seu aniversário! Cada adversário lhe dá R$ 500.', { type: 'receberDeTodos', amount: 500 }),
    c('Habeas corpus', 'Guarde esta carta: ela tira você da prisão uma vez.', { type: 'cartaPrisao' }),
    c('Atalho', 'Avance até a Partida e receba o seu salário.', { type: 'irPara', index: 0 }),
    c('Dica quente', 'Um amigo da bolsa ligou. Avance até Investimento.', { type: 'irPara', index: 22 }),
    c('Convite VIP', 'Avance até o Leilão.', { type: 'irPara', index: 20 }),
    c('Bairro da moda', 'Um terreno seu valorizou! O aluguel dele sobe 50% até o fim do jogo.', { type: 'valorizar' }),
    c('Venda relâmpago', 'Sua coleção de arte foi arrematada. Receba R$ 2.000.', gain(2000)),
    c('Vento a favor', 'Avance 3 casas.', { type: 'andar', steps: 3 }),
  ],
  azar: [
    c('Processo', 'Você foi processado! Pague R$ 2.500.', pay(2500)),
    c('Multa ambiental', 'Obra sem licença. Pague R$ 1.500.', pay(1500)),
    c('Vazamento', 'O encanamento estourou. Pague R$ 800.', pay(800)),
    c('Reforma urgente', 'Pague R$ 300 por nível de construção que você tiver.', { type: 'porConstrucao', amount: -300 }),
    c('Operação surpresa', 'Vá direto para a prisão, sem passar pela Partida.', { type: 'prisao' }),
    c('Rodada por sua conta', 'Você perdeu a aposta. Pague R$ 300 a cada adversário.', { type: 'pagarATodos', amount: 300 }),
    c('Trânsito parado', 'Volte 3 casas.', { type: 'andar', steps: -3 }),
    c('Ataque hacker', 'Pague R$ 2.000 para recuperar seus dados.', pay(2000)),
    c('IPTU atrasado', 'Pague R$ 200 por propriedade sua.', { type: 'porPropriedade', amount: -200 }),
    c('Carro quebrado', 'O guincho custou caro. Pague R$ 500.', pay(500)),
  ],
  evento: [
    c('Crise econômica', 'Todos os jogadores perdem R$ 1.000.', { type: 'todos', amount: -1000 }),
    c('Mercado aquecido', 'O mercado imobiliário está aquecido! Receba R$ 300 por propriedade sua.', { type: 'porPropriedade', amount: 300 }),
    c('Boom imobiliário', 'Todos os aluguéis sobem 50% por 3 rodadas.', { type: 'mercado', mult: 1.5, rounds: 3, label: 'Boom imobiliário' }),
    c('Recessão', 'Todos os aluguéis caem pela metade por 3 rodadas.', { type: 'mercado', mult: 0.5, rounds: 3, label: 'Recessão' }),
    c('Pacote de estímulo', 'O governo ajuda: todos recebem R$ 1.000.', { type: 'todos', amount: 1000 }),
    c('Plano diretor', 'Um terreno seu valorizou! O aluguel dele sobe 50% até o fim do jogo.', { type: 'valorizar' }),
    c('Leilão relâmpago', 'O banco coloca uma propriedade livre em leilão agora.', { type: 'leilao' }),
    c('Imposto sobre fortunas', 'O jogador mais rico paga R$ 2.000 ao banco.', { type: 'maisRico', amount: -2000 }),
    c('Programa social', 'O jogador com menor patrimônio recebe R$ 2.000.', { type: 'maisPobre', amount: 2000 }),
    c('Feira de negócios', 'Seus contatos renderam. Receba R$ 2.500.', gain(2500)),
  ],
};
