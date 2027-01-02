// Definição estática do tabuleiro: 40 casas, categorias e tabelas de aluguel.

export const GROUPS = {
  terreno: { name: 'Terrenos', color: '#2f9e5b', kind: 'cor', build: 500, icon: 'Trees' },
  residencial: { name: 'Residenciais', color: '#f2b705', kind: 'cor', build: 500, icon: 'House' },
  comercial: { name: 'Prédios comerciais', color: '#2477d4', kind: 'cor', build: 1000, icon: 'Building2' },
  shopping: { name: 'Shopping centers', color: '#e8468f', kind: 'cor', build: 1000, icon: 'ShoppingBag' },
  hotel: { name: 'Hotéis', color: '#8b3fd1', kind: 'cor', build: 1500, icon: 'ConciergeBell' },
  tecnologia: { name: 'Empresas de tecnologia', color: '#0fa3a3', kind: 'cor', build: 1500, icon: 'Cpu' },
  nobre: { name: 'Bairros nobres', color: '#e5392f', kind: 'cor', build: 2000, icon: 'Gem' },
  especial: { name: 'Propriedades especiais', color: '#23233a', kind: 'cor', build: 2000, icon: 'Crown' },
  aeroporto: { name: 'Aeroportos', color: '#7b8794', kind: 'transporte', build: 1500, icon: 'Plane' },
  porto: { name: 'Portos', color: '#45688a', kind: 'transporte', build: 1500, icon: 'Ship' },
  empresa: { name: 'Empresas', color: '#b0762d', kind: 'empresa', build: 1000, icon: 'Factory' },
};

const prop = (group, name, price, rents) => ({ type: 'propriedade', group, name, price, rents });
const special = (type, name, icon, color, extra = {}) => ({ type, name, icon, color, ...extra });

export const BOARD = [
  special('partida', 'Partida', 'Flag', '#17b26a'),
  prop('terreno', 'Sítio Boa Vista', 600, [40, 200, 600, 1600, 2800, 4200]),
  special('sorte', 'Sorte', 'Clover', '#17b26a'),
  prop('terreno', 'Chácara do Ipê', 700, [60, 300, 800, 2000, 3400, 5000]),
  special('imposto', 'Imposto de Renda', 'Landmark', '#6b7280', { amount: 2000 }),
  prop('aeroporto', 'Aeroporto Asa Branca', 2000),
  prop('residencial', 'Vila das Flores', 1000, [80, 400, 1000, 2800, 4200, 5800]),
  special('azar', 'Azar', 'CloudLightning', '#e5392f'),
  prop('residencial', 'Rua do Sol', 1000, [80, 400, 1000, 2800, 4200, 5800]),
  prop('residencial', 'Jardim Primavera', 1200, [100, 500, 1200, 3200, 4800, 6400]),
  special('prisao', 'Prisão', 'Lock', '#45688a'),
  prop('comercial', 'Edifício Aurora', 1400, [120, 600, 1700, 4600, 6500, 7800]),
  prop('empresa', 'Solar Energia', 1500),
  prop('comercial', 'Torre Horizonte', 1400, [120, 600, 1700, 4600, 6500, 7800]),
  prop('comercial', 'Galeria Central', 1600, [140, 700, 2000, 5000, 7200, 9000]),
  prop('porto', 'Porto das Âncoras', 2000),
  prop('shopping', 'Shopping Girassol', 1800, [160, 800, 2200, 5600, 7800, 9800]),
  special('evento', 'Evento', 'Newspaper', '#f2711c'),
  prop('shopping', 'Shopping Mirante', 1800, [160, 800, 2200, 5600, 7800, 9800]),
  prop('shopping', 'Mega Mall Cristal', 2000, [180, 900, 2500, 6200, 8400, 10400]),
  special('leilao', 'Leilão', 'Gavel', '#f2711c'),
  prop('hotel', 'Pousada Maré Alta', 2200, [200, 1000, 2800, 7000, 9000, 10800]),
  special('investimento', 'Investimento', 'TrendingUp', '#2477d4'),
  prop('hotel', 'Hotel Serra Azul', 2200, [200, 1000, 2800, 7000, 9000, 10800]),
  prop('hotel', 'Grand Hotel Lumiar', 2400, [220, 1100, 3100, 7400, 9500, 11400]),
  prop('aeroporto', 'Aeroporto Sabiá', 2000),
  prop('tecnologia', 'Pixel Games', 2600, [240, 1200, 3400, 8000, 10000, 11800]),
  prop('tecnologia', 'Nuvem Dados', 2600, [240, 1200, 3400, 8000, 10000, 11800]),
  prop('empresa', 'Conecta Telecom', 1500),
  prop('tecnologia', 'Robótica Ipê', 2800, [260, 1300, 3700, 8500, 10500, 12300]),
  special('detido', 'Vá para a Prisão', 'Siren', '#e5392f'),
  prop('nobre', 'Alameda Imperial', 3000, [290, 1400, 4000, 9000, 11200, 13000]),
  prop('nobre', 'Lago Dourado', 3000, [290, 1400, 4000, 9000, 11200, 13000]),
  special('sorte', 'Sorte', 'Clover', '#17b26a'),
  prop('nobre', 'Mirante das Estrelas', 3200, [310, 1600, 4600, 10000, 12200, 14200]),
  prop('porto', 'Porto Estrela', 2000),
  special('evento', 'Evento', 'Newspaper', '#f2711c'),
  prop('especial', 'Ilha Particular', 3600, [380, 1900, 5200, 11200, 13400, 15500]),
  special('azar', 'Azar', 'CloudLightning', '#e5392f'),
  prop('especial', 'Palácio Império', 4200, [520, 2200, 6200, 14000, 17200, 20500]),
].map((space, index) => ({ ...space, index }));

export const PROPERTY_INDEXES = BOARD.filter((s) => s.type === 'propriedade').map((s) => s.index);
export const JAIL = 10;

export const groupMembers = (group) => BOARD.filter((s) => s.group === group).map((s) => s.index);
const MEMBERS = Object.fromEntries(Object.keys(GROUPS).map((g) => [g, groupMembers(g)]));
export const membersOf = (index) => MEMBERS[BOARD[index].group];

export const kindOf = (index) => GROUPS[BOARD[index].group].kind;
export const maxLevel = (index) => (kindOf(index) === 'cor' ? 5 : 1);
export const buildCost = (index) => GROUPS[BOARD[index].group].build;

const LEVELS = ['Sem construção', '1 casa', '2 casas', '3 casas', 'Prédio', 'Hotel'];
export const levelName = (index, level) =>
  kindOf(index) === 'cor' ? LEVELS[level] : level ? 'Ampliado' : 'Sem ampliação';
