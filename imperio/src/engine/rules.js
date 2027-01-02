// Todos os números que definem a economia do jogo.
export const RULES = {
  startCash: 15000,
  salary: 2000,
  jailFine: 500,
  maxJailTurns: 3,
  mortgageRate: 0.5,
  unmortgageRate: 0.55,
  sellRate: 0.7, // venda de propriedade ao banco
  sellBuildingRate: 0.5,
  loanStep: 1000,
  loanMin: 2000,
  loanMax: 10000,
  loanInterest: 0.1, // cobrado ao passar pela Partida
  auctionStep: 100,
  transportRent: [250, 500, 1000, 2000],
  companyFactor: [40, 100],
  maxTradesPerTurn: 4,
  fixedIncomeRate: 0.25,
  noAuctionBonus: 500,
  boostStep: 0.5,
  boostMax: 1,
};

export const INVEST_AMOUNTS = [1000, 2000, 3000, 5000];

// `returns[d-1]` é o multiplicador devolvido conforme o dado de mercado.
export const INVESTMENTS = {
  fixa: { name: 'Renda fixa', risk: 'Seguro', text: 'Volta com +25% na próxima vez que você passar pela Partida.' },
  acoes: {
    name: 'Ações', risk: 'Moderado', returns: [0.5, 0.5, 1.2, 1.2, 1.8, 1.8],
    text: 'Dado 1–2: perde metade. 3–4: +20%. 5–6: +80%.',
  },
  startup: {
    name: 'Startup', risk: 'Arriscado', returns: [0, 0, 0, 0, 2, 5],
    text: 'Dado 1–4: perde tudo. 5: dobra. 6: multiplica por 5.',
  },
};

export const COLORS = ['#ff4d3d', '#2f7bff', '#17b26a', '#ffb800', '#9b51e0', '#00a9c7'];
export const COLOR_NAMES = ['Vermelho', 'Azul', 'Verde', 'Amarelo', 'Roxo', 'Turquesa'];
export const PAWNS = ['foguete', 'coroa', 'diamante', 'carro', 'barco', 'aviao'];
export const PAWN_NAMES = {
  foguete: 'Foguete', coroa: 'Coroa', diamante: 'Diamante', carro: 'Carro', barco: 'Barco', aviao: 'Avião',
};
export const CHARACTERS = {
  estela: { name: 'Dona Estela', bio: 'Rainha do café' },
  tobias: { name: 'Barão Tobias', bio: 'Herdeiro de fazendas' },
  nina: { name: 'Nina Bytes', bio: 'Gênio das startups' },
  onofre: { name: 'Seu Onofre', bio: 'Construiu tudo do zero' },
  coral: { name: 'Madame Coral', bio: 'Dona de resorts' },
  falcao: { name: 'Dr. Falcão', bio: 'Tubarão da bolsa' },
};
export const AI_LEVELS = { facil: 'Fácil', normal: 'Normal', dificil: 'Difícil' };

export const money = (n) => `${n < 0 ? '−' : ''}R$ ${Math.abs(Math.round(n)).toString().replace(/\B(?=(\d{3})+$)/g, '.')}`;
