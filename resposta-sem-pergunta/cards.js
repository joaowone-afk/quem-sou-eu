// Uma frase por linha: pergunta secreta | resposta | outras formas aceitas da resposta.
// Letras maiúsculas, acentos, pontuação e artigo no começo ("o", "a") são ignorados na conferência.
const CARDS = `
Quem fez o gol da final da Copa de 2002?|Ronaldo|Ronaldo Fenômeno|Ronaldo Nazário|Fenômeno
Qual é o maior planeta do nosso Sistema Solar?|Júpiter
Qual é a capital da Austrália?|Camberra|Canberra
Quem pintou o famoso quadro da Mona Lisa?|Leonardo da Vinci|Da Vinci|Leonardo
Qual é o maior animal que existe no mundo?|Baleia-azul|Baleia
Quem escreveu o livro Dom Casmurro?|Machado de Assis|Machado
Qual é o rio mais extenso do Brasil?|Rio Amazonas|Amazonas
Em que cidade fica a Torre Eiffel?|Paris
Qual país venceu a Copa do Mundo de 2014?|Alemanha
Quantos jogadores de cada time entram em campo no futebol?|11|Onze|11 jogadores|Onze jogadores
Quem foi o primeiro homem a pisar na Lua?|Neil Armstrong|Armstrong
Qual animal é conhecido como o rei da selva?|Leão
Qual é o menor país do mundo?|Vaticano|Cidade do Vaticano
Em que continente fica o deserto do Saara?|África
Qual fruta é usada para fazer o vinho?|Uva|Uvas
Quem proclamou a independência do Brasil?|Dom Pedro I|Dom Pedro|Dom Pedro Primeiro|D. Pedro I|D. Pedro|Pedro I
Qual é a língua oficial do Egito?|Árabe
Quantos dias tem um ano bissexto?|366|366 dias|Trezentos e sessenta e seis
Qual é a capital do estado da Bahia?|Salvador
Quem é o melhor amigo do Bob Esponja?|Patrick|Patrick Estrela
Qual é o nome do cachorro do Mickey?|Pluto
Em que país nasceu o cantor Bob Marley?|Jamaica
Qual cantor ficou conhecido como o Rei do Pop?|Michael Jackson
Que inseto produz o mel que a gente come?|Abelha|Abelhas
Qual é a cor da esmeralda?|Verde
Quantas patas tem uma aranha?|8|Oito|8 patas|Oito patas
Quem inventou o avião 14-Bis?|Santos Dumont|Alberto Santos Dumont|Dumont
Qual é a moeda usada no Japão?|Iene|Yen
Em qual cidade fica o Cristo Redentor?|Rio de Janeiro|Rio
Qual é o órgão que bombeia sangue pelo corpo?|Coração
Qual planeta é conhecido como planeta vermelho?|Marte
Quem descobriu o Brasil no ano de 1500?|Pedro Álvares Cabral|Cabral
Qual é a maior floresta tropical do mundo?|Floresta Amazônica|Amazônia|Amazônica|Floresta Amazônia
Qual é o nome do bruxo criado por J.K. Rowling?|Harry Potter|Harry
Que animal aparece na nota de cem reais?|Garoupa
Que animal aparece na nota de cinquenta reais?|Onça-pintada|Onça
Que animal aparece na nota de duzentos reais?|Lobo-guará
Que cor aparece quando misturamos azul e amarelo?|Verde
Que cor aparece quando misturamos azul e vermelho?|Roxo|Violeta|Púrpura
Que cor aparece quando misturamos vermelho e amarelo?|Laranja|Alaranjado
Quantos minutos tem uma hora e meia?|90|Noventa|90 minutos|Noventa minutos
Qual é o ingrediente principal do guacamole?|Abacate
De qual país veio o sushi?|Japão
De qual país veio a pizza napolitana?|Itália
Qual é o esporte praticado por Gustavo Kuerten?|Tênis
Qual piloto brasileiro foi tricampeão mundial pela equipe McLaren?|Ayrton Senna|Senna
Quem é o alter ego do Batman?|Bruce Wayne
Quem é o alter ego do Homem-Aranha original?|Peter Parker
Em que cidade vive o herói Batman?|Gotham City|Gotham
Qual é o nome do boneco vaqueiro de Toy Story?|Woody
Qual é o nome da rainha do gelo de Frozen?|Elsa
Que princesa perdeu o sapatinho de cristal no baile?|Cinderela|Gata Borralheira
Que princesa mordeu uma maçã envenenada pela rainha má?|Branca de Neve
Qual boneco de madeira cresce o nariz quando mente?|Pinóquio
Quem criou a Turma da Mônica?|Mauricio de Sousa|Maurício de Souza
Qual personagem da Turma da Mônica tem medo de água?|Cascão
Qual personagem da Turma da Mônica troca as letras?|Cebolinha
Qual personagem da Turma da Mônica adora comer melancia?|Magali
Quem escreveu o Sítio do Picapau Amarelo?|Monteiro Lobato|Lobato
Qual boneca de pano fala sem parar no Sítio do Picapau Amarelo?|Emília
Qual personagem do folclore tem uma perna só?|Saci|Saci-Pererê
Qual personagem do folclore tem os pés virados para trás?|Curupira
Quem é a mãe do Quico no seriado Chaves?|Dona Florinda|Florinda
Quem devia catorze meses de aluguel no seriado Chaves?|Seu Madruga|Madruga
Qual é a comida favorita do Chaves?|Sanduíche de presunto|Pão com presunto
Qual é o maior oceano do planeta?|Oceano Pacífico|Pacífico
Qual é a montanha mais alta do mundo?|Monte Everest|Everest
Em qual país ficam as pirâmides de Gizé?|Egito
Em qual país fica a cidade de Machu Picchu?|Peru
Em qual cidade fica a Estátua da Liberdade?|Nova York|Nova Iorque|New York
Em qual cidade fica o antigo Coliseu?|Roma
Em qual cidade fica o relógio Big Ben?|Londres
Qual país tem o formato de uma bota?|Itália
Qual é a capital da Argentina?|Buenos Aires
Qual é a capital de Portugal?|Lisboa
Qual é a capital do Canadá?|Ottawa|Otava
Qual é a capital do Uruguai?|Montevidéu|Montevideo
Qual é a capital da Alemanha?|Berlim
Qual é a capital da Espanha?|Madri|Madrid
Qual é a capital da Rússia?|Moscou|Moscovo
Qual é a capital do estado do Ceará?|Fortaleza
Qual é a capital do estado de Minas Gerais?|Belo Horizonte|BH
Qual é a capital do estado do Paraná?|Curitiba
Qual é a capital do estado de Pernambuco?|Recife
Qual é a capital do estado do Amazonas?|Manaus
Qual é a capital do estado do Pará?|Belém
Qual é a capital do estado do Rio Grande do Sul?|Porto Alegre
Qual é a capital do estado de Santa Catarina?|Florianópolis|Floripa
Qual estado brasileiro tem o maior território?|Amazonas
Qual é a cidade mais populosa do Brasil?|São Paulo
Em que estado ficam os Lençóis Maranhenses?|Maranhão
Em que estado fica o arquipélago de Fernando de Noronha?|Pernambuco
Em que estado fica a cidade histórica de Ouro Preto?|Minas Gerais
Quantos estados tem o Brasil sem contar o Distrito Federal?|26|Vinte e seis|26 estados
Quem foi o primeiro presidente do Brasil?|Deodoro da Fonseca|Marechal Deodoro|Deodoro|Marechal Deodoro da Fonseca
Qual princesa assinou a Lei Áurea?|Princesa Isabel|Isabel
Em que ano foi assinada a Lei Áurea?|1888
Em que ano o homem pisou na Lua pela primeira vez?|1969
Em que ano caiu o Muro de Berlim?|1989
Em que ano começou a Segunda Guerra Mundial?|1939
Em que ano terminou a Segunda Guerra Mundial?|1945
Que navio famoso afundou depois de bater num iceberg em 1912?|Titanic
Qual rainha do Egito namorou Júlio César?|Cleópatra
Qual imperador francês perdeu a batalha de Waterloo?|Napoleão Bonaparte|Napoleão
Quem pintou o quadro A Noite Estrelada?|Vincent van Gogh|Van Gogh
Quem pintou o teto da Capela Sistina?|Michelangelo|Miguel Ângelo
Quem pintou o quadro Abaporu?|Tarsila do Amaral|Tarsila
Quem escreveu a peça Romeu e Julieta?|William Shakespeare|Shakespeare
Quem escreveu o livro O Pequeno Príncipe?|Antoine de Saint-Exupéry|Saint-Exupéry|Exupéry
Quem escreveu o livro A Hora da Estrela?|Clarice Lispector|Clarice
Quem escreveu o livro Capitães da Areia?|Jorge Amado
Qual detetive mora na Baker Street em Londres?|Sherlock Holmes|Sherlock
Quem criou a teoria da relatividade?|Albert Einstein|Einstein
Qual cientista descobriu a gravidade vendo uma maçã cair?|Isaac Newton|Newton
Qual é o planeta mais próximo do Sol?|Mercúrio
Qual planeta é famoso pelos seus anéis?|Saturno
Qual é o satélite natural da Terra?|Lua
Qual é a estrela mais próxima da Terra?|Sol
Quantos planetas tem o nosso Sistema Solar?|8|Oito|8 planetas|Oito planetas
Qual gás faz os balões de festa flutuarem?|Hélio
Qual é a fórmula química da água?|H2O
A quantos graus Celsius a água ferve no nível do mar?|100|Cem|100 graus|Cem graus
Qual é o maior órgão do corpo humano?|Pele
Qual é o maior osso do corpo humano?|Fêmur
Quantos ossos tem o corpo de um adulto?|206|Duzentos e seis|206 ossos
Quantos dentes tem um adulto contando os sisos?|32|Trinta e dois|32 dentes
Qual órgão do corpo controla os nossos pensamentos?|Cérebro
Qual vitamina o corpo produz tomando sol?|Vitamina D|D
Qual animal terrestre corre mais rápido que todos?|Guepardo|Chita
Qual é o animal terrestre mais alto do mundo?|Girafa
Qual é a maior ave do mundo?|Avestruz
Qual mamífero é capaz de voar?|Morcego
Qual animal carrega o filhote em uma bolsa na barriga?|Canguru
Qual animal muda de cor para se camuflar?|Camaleão|Polvo
Qual animal tem listras pretas e brancas?|Zebra
Qual animal come só bambu e vive na China?|Panda|Urso panda|Panda gigante
Qual animal guarda água e gordura para atravessar o deserto?|Camelo|Dromedário
Quantos braços tem um polvo?|8|Oito|8 braços|Oito braços
Em que a lagarta se transforma quando sai do casulo?|Borboleta|Mariposa
Qual é o coletivo de lobos?|Alcateia
Qual é o coletivo de peixes?|Cardume
Qual jogador é chamado de Rei do Futebol?|Pelé|Edson Arantes do Nascimento
Qual seleção tem mais títulos da Copa do Mundo?|Brasil
Quem ganhou a Copa do Mundo de 2022?|Argentina
Quem ganhou a Copa do Mundo de 2018?|França
Qual jogador argentino fez o gol da Mão de Deus?|Diego Maradona|Maradona
Qual jogadora de futebol foi eleita seis vezes a melhor do mundo?|Marta|Marta Vieira da Silva
Qual velocista jamaicano é o homem mais rápido do mundo?|Usain Bolt|Bolt
Qual nadador ganhou mais medalhas olímpicas na história?|Michael Phelps|Phelps
Em que cidade brasileira aconteceram as Olimpíadas de 2016?|Rio de Janeiro|Rio
De quantos em quantos anos acontece a Copa do Mundo?|4|Quatro|4 anos|Quatro anos
Quantos anéis tem o símbolo das Olimpíadas?|5|Cinco|5 anéis|Cinco anéis
Quantos jogadores de cada time ficam em quadra no vôlei?|6|Seis|6 jogadores|Seis jogadores
Quantos jogadores de cada time ficam em quadra no basquete?|5|Cinco|5 jogadores|Cinco jogadores
Em qual estádio carioca foi a final da Copa de 2014?|Maracanã
Que esporte usa raquete, peteca e rede?|Badminton
Qual peça do xadrez anda em forma de L?|Cavalo
Quantas casas tem um tabuleiro de xadrez?|64|Sessenta e quatro|64 casas
Qual banda inglesa cantava a música Hey Jude?|The Beatles|Beatles
Qual banda inglesa cantava a música Bohemian Rhapsody?|Queen
Quem era o vocalista original da banda Queen?|Freddie Mercury|Fred Mercury
Quem era o vocalista da banda Legião Urbana?|Renato Russo
Qual cantora brasileira é conhecida como Rainha dos Baixinhos?|Xuxa|Xuxa Meneghel
Qual cantor é chamado de Rei no especial de Natal da Globo?|Roberto Carlos
Qual compositor surdo escreveu a Nona Sinfonia?|Ludwig van Beethoven|Beethoven
Quantas cordas tem um violão comum?|6|Seis|6 cordas|Seis cordas
Qual instrumento musical tem teclas pretas e brancas?|Piano|Teclado
Qual encanador da Nintendo usa um boné vermelho?|Mario|Super Mario
Qual ouriço azul corre muito rápido nos videogames?|Sonic
Qual pokémon amarelo é o parceiro do Ash?|Pikachu
Qual jogo usa blocos para construir um mundo quadrado?|Minecraft
Qual empresa criou o telefone iPhone?|Apple
Quem fundou a Microsoft junto com Paul Allen?|Bill Gates|Gates
Quem criou a rede social Facebook?|Mark Zuckerberg|Zuckerberg
Qual cor de semáforo manda o carro parar?|Vermelho|Vermelha
Quantas cores tem o arco-íris?|7|Sete|7 cores|Sete cores
Quantos segundos tem um minuto?|60|Sessenta|60 segundos|Sessenta segundos
Qual é o mês mais curto do ano?|Fevereiro
Em que dia e mês comemoramos o Natal?|25 de dezembro|Vinte e cinco de dezembro|25/12
Em que mês comemoramos a independência do Brasil?|Setembro
Em que mês fazemos as festas de São João no Brasil?|Junho
Quem entrega presentes para as crianças na noite de Natal?|Papai Noel|Noel
Qual bicho traz os ovos de chocolate na Páscoa?|Coelho|Coelhinho|Coelho da Páscoa
Qual grão usamos para fazer pipoca?|Milho|Milho de pipoca
Qual doce brasileiro leva leite condensado e chocolate em bolinhas?|Brigadeiro
Qual bebida quente os gaúchos tomam na cuia?|Chimarrão|Mate
Qual prato brasileiro mistura feijão preto e carne de porco?|Feijoada
Qual bolinho baiano é frito no azeite de dendê?|Acarajé
Qual bebida brasileira leva limão, açúcar e cachaça?|Caipirinha
Quem traiu Jesus por trinta moedas de prata?|Judas|Judas Iscariotes
Quem construiu a arca antes do dilúvio?|Noé
Quem derrotou o gigante Golias com uma funda?|Davi|Rei Davi
Qual deus grego comanda os raios no Olimpo?|Zeus
Qual deus nórdico usa um martelo mágico?|Thor
Qual deus grego governa os mares?|Poseidon|Posêidon
Qual monstro grego tem cobras no lugar dos cabelos?|Medusa
Qual atriz brasileira fez o filme Central do Brasil?|Fernanda Montenegro
Qual ator fez o personagem Jack no filme Titanic?|Leonardo DiCaprio|DiCaprio
Qual ator fez o Capitão Jack Sparrow no cinema?|Johnny Depp
Qual vilão usa capacete preto e respira forte em Star Wars?|Darth Vader|Vader
Qual ogro verde é amigo de um burro falante?|Shrek
Qual gorila gigante escala um prédio em Nova York?|King Kong
Qual herói da Marvel usa um escudo redondo?|Capitão América
Qual herói da Marvel fica verde quando sente raiva?|Hulk
Qual peixinho laranja se perde do pai no filme da Pixar?|Nemo
`.trim().split('\n').map((l, id) => { const [q, ...a] = l.split('|'); return { id, q, a }; });
if (typeof module !== 'undefined') module.exports = CARDS;
