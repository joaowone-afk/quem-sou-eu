// Uma frase por linha: pergunta secreta | resposta | outras formas aceitas da resposta.
// As frases são longas de propósito: primeiro a descrição, no fim a pergunta (de 13 a 24 palavras).
// Letras maiúsculas, acentos, pontuação e artigo no começo ("o", "a") são ignorados na conferência.
const CARDS = `
Cheia de ladeiras, banhada pelo rio Tejo, famosa pelos bondinhos amarelos e pelo fado, qual é a capital de Portugal?|Lisboa
Cidade do tango, do Obelisco e da Casa Rosada, apaixonada por futebol e churrasco, qual é a capital da Argentina?|Buenos Aires
Planejada do zero no meio dos cangurus, menos famosa que Sydney e Melbourne, qual é a capital da Austrália?|Camberra|Canberra
Cortada pelo rio Sena, cheia de cafés, museus e casais apaixonados, em qual cidade fica a Torre Eiffel?|Paris
Dividida por um muro durante quase trinta anos e cheia de história e cerveja, qual é a capital da Alemanha?|Berlim
Fria no inverno, cheia de igrejas coloridas e dona da famosa Praça Vermelha, qual é a capital da Rússia?|Moscou|Moscovo
Às margens do rio da Prata, tranquila, com uma longa avenida beira-mar chamada Rambla, qual é a capital do Uruguai?|Montevidéu|Montevideo
Terra do Museu do Prado, do Parque do Retiro e de um time cheio de títulos europeus, qual é a capital da Espanha?|Madri|Madrid
Menos conhecida que Toronto e Montreal, com um canal que vira pista de patinação no inverno, qual é a capital do Canadá?|Ottawa|Otava
Com ônibus vermelhos de dois andares, guardas de chapéu alto e muita chuva, em qual cidade fica o Big Ben?|Londres
Antiga sede de um império, cheia de fontes, ruínas e gladiadores fantasiados para turistas, em qual cidade fica o Coliseu?|Roma
Com táxis amarelos, arranha-céus e um parque enorme no meio dos prédios, em qual cidade fica a Estátua da Liberdade?|Nova York|Nova Iorque|New York
Com praias famosas, morros, samba e um bondinho que sobe uma pedra enorme, em qual cidade fica o Cristo Redentor?|Rio de Janeiro|Rio
Terra do Pelourinho, do Elevador Lacerda, do axé e de um carnaval atrás do trio elétrico, qual é a capital da Bahia?|Salvador
Terra do sol, da praia de Iracema, do humor e da Praia do Futuro, qual é a capital do Ceará?|Fortaleza
Cercada de montanhas, famosa pelos botecos, pelo pão de queijo e pela lagoa da Pampulha, qual é a capital de Minas Gerais?|Belo Horizonte|BH
Conhecida pelo frio, pelo Jardim Botânico e pelos ônibus que param em estações de tubo, qual é a capital do Paraná?|Curitiba
Cortada por rios e pontes, terra do frevo e do Galo da Madrugada, qual é a capital de Pernambuco?|Recife
Quente, úmida, cercada pela floresta e dona de um teatro luxuoso da época da borracha, qual é a capital do Amazonas?|Manaus
Terra do Círio de Nazaré, do mercado Ver-o-Peso e da chuva quase todo fim de tarde, qual é a capital do Pará?|Belém
À beira do lago Guaíba, com chimarrão na mão e rivalidade entre Grêmio e Internacional, qual é a capital gaúcha?|Porto Alegre
Conhecida como Ilha da Magia, com dezenas de praias e uma ponte pênsil iluminada, qual é a capital de Santa Catarina?|Florianópolis|Floripa
Com trânsito pesado, gente do mundo todo e uma avenida chamada Paulista, qual é a cidade mais populosa do Brasil?|São Paulo
Inaugurada em 1960, desenhada em forma de avião e cheia de políticos e prédios modernos, qual é a capital do Brasil?|Brasília
Com dunas brancas enormes e lagoas de água doce que aparecem depois das chuvas, em que estado ficam os Lençóis Maranhenses?|Maranhão
Com golfinhos, mar transparente e praias eleitas entre as mais bonitas do mundo, a que estado pertence Fernando de Noronha?|Pernambuco
Com ladeiras de pedra, igrejas douradas e obras de Aleijadinho, em que estado fica a cidade histórica de Ouro Preto?|Minas Gerais
Visto no mapa, parece uma bota chutando uma bola, e lá nasceram a pizza e a lasanha: que país é esse?|Itália
Com faraós, múmias, deserto e um rio enorme chamado Nilo, em que país ficam as pirâmides de Gizé?|Egito
No alto dos Andes, cercada de lhamas e construída pelos incas, em que país fica a cidade perdida de Machu Picchu?|Peru
Com templos, cerejeiras, trens rápidos, robôs, mangás e lutadores de sumô, de qual país veio o sushi?|Japão
Terra do reggae, das praias caribenhas e dos corredores mais rápidos do mundo, em que país nasceu o cantor Bob Marley?|Jamaica
Com uma muralha de milhares de quilômetros, pandas e muita gente, qual país asiático tem Pequim como capital?|China
Com vacas enfeitadas, Alpes cobertos de neve, relógios caros, chocolates e queijo cheio de buracos, que país europeu é esse?|Suíça
Terra dos moinhos de vento, das tulipas, dos tamancos de madeira e das bicicletas, em que país fica Amsterdã?|Holanda|Países Baixos
Com tequila, sombreros, mariachis, pimenta forte e uma festa colorida para os mortos, que país é esse?|México
Terra do Taj Mahal, das vacas sagradas, do curry e dos filmes de Bollywood, que país é esse?|Índia
Governado pelo papa, protegido por guardas de uniforme colorido e cercado por Roma, qual é o menor país do mundo?|Vaticano|Cidade do Vaticano
Com leões, girafas, safáris e mais de cinquenta países, em que continente fica o enorme e escaldante deserto do Saara?|África
Coberto de gelo, habitado por pinguins e cientistas, sem nenhuma cidade ou país, qual é o continente mais frio do mundo?|Antártida|Antártica
Cheio de ilhas paradisíacas, vulcões submersos e fossas profundas, qual é o maior oceano do planeta?|Oceano Pacífico|Pacífico
Coberta de neve, na fronteira do Nepal, sonho e pesadelo de muitos alpinistas, qual é a montanha mais alta do mundo?|Monte Everest|Everest
Cheia de rios, onças, araras, botos e povos indígenas, qual é a maior floresta tropical do mundo?|Floresta Amazônica|Amazônia|Amazônica|Floresta Amazônia
Usada em sushi, animes e lojas de eletrônicos, com notas de mil e moedas furadas, qual é a moeda do Japão?|Iene|Yen
Gigante, feito de gás e com uma enorme mancha vermelha, qual é o maior planeta do nosso Sistema Solar?|Júpiter
Coberto de poeira enferrujada, visitado por robôs e sonho dos fãs de extraterrestres, qual é o planeta vermelho?|Marte
Pequeno, cheio de crateras, muito quente de dia e gelado à noite, qual é o planeta mais próximo do Sol?|Mercúrio
Enorme, gasoso e com dezenas de luas, qual planeta é famoso pelos grandes anéis de gelo e poeira?|Saturno
Muda de fase, mexe com as marés, inspira namorados e lobisomens, qual é o satélite natural da Terra?|Lua
Nasce toda manhã, bronzeia, queima e ilumina o dia inteiro, qual é a estrela mais próxima da Terra?|Sol
Mais leve que o ar, deixa a voz engraçada e enche balões que sobem sozinhos nas festas: que gás é esse?|Hélio
Aparece no céu quando chove e faz sol, e dizem que tem ouro no final: quantas cores tem o arco-íris?|7|Sete|7 cores|Sete cores
Transparente, sem gosto, sem cheiro e essencial para beber, lavar e cozinhar, qual é a fórmula química da água?|H2O
Cabeludo, com a língua de fora numa foto famosa, qual gênio alemão criou a teoria da relatividade?|Albert Einstein|Einstein
Sentado no jardim, segundo a lenda, qual cientista inglês pensou na gravidade ao ver uma maçã cair?|Isaac Newton|Newton
Vestindo roupa branca, capacete e botas pesadas, em julho de 1969, qual astronauta pisou primeiro na Lua?|Neil Armstrong|Armstrong
Mineiro elegante, de chapéu e bigode, morando em Paris, quem voou diante do público com o avião 14-Bis em 1906?|Santos Dumont|Alberto Santos Dumont|Dumont
Bate sem parar, acelera quando a gente corre ou se apaixona, qual órgão bombeia o sangue pelo corpo?|Coração
Arrepia, bronzeia, enruga com a idade e cobre a gente da cabeça aos pés, qual é o maior órgão do corpo?|Pele
Fica na coxa, é muito resistente e ajuda a sustentar o peso quando andamos, qual é o maior osso do corpo?|Fêmur
Parecido com uma noz, protegido pelo crânio e dividido em dois lados, qual órgão controla nossos pensamentos e movimentos?|Cérebro
Contando os quatro sisos, que costumam doer e ir embora no dentista, quantos dentes tem um adulto?|32|Trinta e dois|32 dentes
Faz bem para os ossos e o corpo produz quando tomamos um pouco de sol pela manhã: que vitamina é essa?|Vitamina D|D
Gigante dos mares, maior que qualquer dinossauro conhecido, com um coração enorme, qual é o maior animal do mundo?|Baleia-azul|Baleia
Com juba imponente, rugido forte e muitas horas de soneca por dia, qual animal é chamado de rei da selva?|Leão
Magro, pintado e com manchas parecidas com lágrimas no rosto, qual é o animal terrestre mais rápido do mundo?|Guepardo|Chita
Com pescoço comprido, manchas marrons e língua escura, qual é o animal terrestre mais alto do mundo?|Girafa
Corre muito, tem pernas longas e bota ovos enormes, mas não consegue voar: qual é a maior ave do mundo?|Avestruz
Dorme de cabeça para baixo, sai à noite e se orienta pelos sons, qual é o único mamífero que voa?|Morcego
Pula longe, luta boxe nos desenhos animados e leva o filhote numa bolsa na barriga: que animal australiano é esse?|Canguru
Tem olhos que giram para lados diferentes, língua comprida e pele que muda de cor: que réptil é esse?|Camaleão
Parece um cavalo de pijama, vive nas savanas africanas e foge dos leões: que animal listrado é esse?|Zebra
Fofo, preguiçoso, preto e branco, qual animal chinês passa quase o dia inteiro comendo bambu?|Panda|Urso panda|Panda gigante
Aguenta dias sem beber, atravessa desertos carregando gente e bagagem, e tem corcovas nas costas: que animal é esse?|Camelo|Dromedário
Vive no mar, solta tinta quando se assusta e é muito inteligente: quantos braços tem um polvo?|8|Oito|8 braços|Oito braços
Tece teias, come insetos, assusta muita gente no banheiro e não é um inseto: quantas patas tem uma aranha?|8|Oito|8 patas|Oito patas
Começou como lagarta comilona, dormiu num casulo e saiu voando com asas coloridas de flor em flor: que inseto é esse?|Borboleta
Trabalha em equipe, dança para avisar onde há flores e tem ferrão: que inseto produz o mel?|Abelha|Abelhas
Tem tromba, orelhas enormes, presas de marfim e, dizem por aí, uma memória que nunca falha: que animal é esse?|Elefante
Anda devagar, vive muitos anos, esconde a cabeça e carrega a própria casa nas costas: que animal é esse?|Tartaruga|Jabuti|Cágado
Anda engraçado, nada muito bem, parece usar terno e vive no gelo do sul do planeta: que ave é essa?|Pinguim
Pintada, forte, boa nadadora e moradora do Pantanal, que animal brasileiro aparece na nota de cinquenta reais?|Onça-pintada|Onça
Com pernas finas, pelo alaranjado e jeito de raposa gigante, que animal do Cerrado aparece na nota de duzentos reais?|Lobo-guará
Uivam para a lua, caçam juntos e assustaram os três porquinhos, qual é o coletivo desses animais, os lobos?|Alcateia
Baixinho, de chapéu e montado num cavalo no quadro famoso, qual imperador francês perdeu a batalha de Waterloo?|Napoleão Bonaparte|Napoleão
Poderosa, inteligente, envolvida com Júlio César e Marco Antônio, qual foi a rainha mais famosa do Egito?|Cleópatra
Saindo de Portugal rumo às Índias, com caravelas e muitos marinheiros, quem chegou ao Brasil em abril de 1500?|Pedro Álvares Cabral|Cabral
Genovês, a serviço da Espanha, com as embarcações Santa Maria, Pinta e Niña, quem chegou à América em 1492?|Cristóvão Colombo|Colombo
Às margens do riacho Ipiranga, segundo a história, gritando com a espada erguida, quem proclamou a independência do Brasil?|Dom Pedro I|Dom Pedro|Dom Pedro Primeiro|D. Pedro I|D. Pedro|Pedro I
Filha de Dom Pedro II, regente do império em maio de 1888, qual princesa assinou a Lei Áurea?|Princesa Isabel|Isabel
Militar de barba branca, alagoano e chefe da proclamação da República em 1889, quem foi o primeiro presidente do Brasil?|Deodoro da Fonseca|Marechal Deodoro|Deodoro|Marechal Deodoro da Fonseca
Dentista amador, mineiro e enforcado no dia 21 de abril, qual herói da Inconfidência Mineira ganhou até feriado?|Tiradentes|Joaquim José da Silva Xavier
Líder do maior quilombo do Brasil, em Palmares, quem é lembrado todo ano no Dia da Consciência Negra?|Zumbi|Zumbi dos Palmares
Chamado de inafundável, luxuoso e cheio de gente rica e imigrantes, qual navio bateu num iceberg em 1912?|Titanic
Preso por vinte e sete anos, lutou contra o apartheid e virou presidente da África do Sul: quem foi ele?|Nelson Mandela|Mandela
Magro, de óculos redondos e roupa simples, quem liderou a independência da Índia sem usar violência?|Mahatma Gandhi|Gandhi
Com sorriso misterioso, atrás de vidro blindado no Museu do Louvre e sempre cercada de turistas, quem pintou a Mona Lisa?|Leonardo da Vinci|Da Vinci|Leonardo
Ruivo, holandês e famoso por perder parte da orelha, quem pintou os girassóis e a Noite Estrelada?|Vincent van Gogh|Van Gogh
Com sobrancelhas marcantes, flores no cabelo e muitos autorretratos coloridos, qual foi a pintora mexicana mais famosa?|Frida Kahlo|Frida
Com um pé gigante, cabeça minúscula, sol e um cacto, quem pintou o quadro brasileiro Abaporu?|Tarsila do Amaral|Tarsila
Deitado em andaimes, olhando para cima durante anos e pintando a criação de Adão, quem decorou o teto da Capela Sistina?|Michelangelo|Miguel Ângelo
Com olhos de ressaca, ciúme e a dúvida eterna sobre a traição de Capitu, quem escreveu Dom Casmurro?|Machado de Assis|Machado
Com duas famílias inimigas, uma varanda, veneno e um amor proibido em Verona, quem escreveu Romeu e Julieta?|William Shakespeare|Shakespeare
Com uma rosa, uma raposa, um carneiro e um planeta minúsculo, qual aviador francês escreveu O Pequeno Príncipe?|Antoine de Saint-Exupéry|Saint-Exupéry|Exupéry
Com histórias de Gabriela, Dona Flor e os meninos de rua de Capitães da Areia, qual escritor baiano as criou?|Jorge Amado
Com Narizinho, Pedrinho, Dona Benta e uma cozinheira de mão cheia, quem escreveu o Sítio do Picapau Amarelo?|Monteiro Lobato|Lobato
Tagarela, atrevida, feita de retalhos e recheada de macela, qual é a boneca de pano do Sítio do Picapau Amarelo?|Emília
Com cachimbo, lupa, violino e um parceiro chamado Watson, qual detetive inglês mora na Baker Street?|Sherlock Holmes|Sherlock
Com óculos redondos, varinha, coruja e cicatriz de raio na testa, qual bruxinho estudou em Hogwarts?|Harry Potter|Harry
Montado num cavalo magro, ao lado de Sancho Pança, qual cavaleiro sonhador atacou moinhos de vento pensando que eram gigantes?|Dom Quixote|Don Quixote|Quixote
Com vestidinho vermelho, dentes grandes, um coelho azul e muita força, qual personagem de Mauricio de Sousa é dona da rua?|Mônica
Sujinho, inteligente, amigo da Mônica e sempre de guarda-chuva por precaução, qual personagem tem medo de água?|Cascão
Com cinco fios de cabelo e planos infalíveis que sempre falham, qual personagem da turminha troca o R pelo L?|Cebolinha
Magrinha, de vestido amarelo, dona de um gato branco e louca por melancia, qual é a amiga comilona da Mônica?|Magali
Com gorro vermelho, cachimbo, redemoinhos e muita travessura, qual personagem do folclore brasileiro tem uma perna só?|Saci|Saci-Pererê
Com cabelo de fogo e pegadas que enganam caçadores, qual protetor da floresta tem os pés virados para trás?|Curupira
Metade mulher, metade peixe, com canto que hipnotiza pescadores nos rios, qual é a personagem do folclore brasileiro?|Iara|Mãe d'água|Sereia Iara|Sereia
Em vez de cabeça tem fogo, assusta viajantes à noite e galopa sem parar: que personagem do folclore é essa?|Mula sem cabeça
De bigode, chapéu e camiseta preta, fugindo do Senhor Barriga, quem devia catorze meses de aluguel na vila do Chaves?|Seu Madruga|Madruga
De bobes no cabelo, avental e sempre pronta para dar tapas no Seu Madruga, quem é a mãe do Quico?|Dona Florinda|Florinda
Com antenas vermelhas, marreta biônica e um coração amarelo no peito, qual herói atrapalhado contava com a sua astúcia?|Chapolin Colorado|Chapolin
Quadrado, amarelo, alegre e morador de um abacaxi no fundo do mar, qual personagem trabalha no Siri Cascudo?|Bob Esponja|Bob Esponja Calça Quadrada
Rosa, preguiçoso, de sunga verde e morador debaixo de uma pedra, quem é o melhor amigo do Bob Esponja?|Patrick|Patrick Estrela
Careca, barrigudo, louco por rosquinhas e cerveja, qual pai de família amarelo trabalha na usina nuclear de Springfield?|Homer Simpson|Homer
De orelhas redondas, luvas brancas e namorado da Minnie, qual é o ratinho mais famoso da Disney?|Mickey|Mickey Mouse
Peixinho laranja de listras brancas, com uma nadadeira menor, quem se perde do pai superprotetor na Austrália?|Nemo
De chapéu, estrela de xerife e uma cobra na bota, qual boneco caubói é o melhor amigo do Buzz Lightyear?|Woody
Com trança loira, vestido azul e poderes de gelo, qual rainha cantou Livre Estou no filme Frozen?|Elsa
Com madrasta malvada, fada madrinha e carruagem de abóbora, qual princesa perdeu o sapatinho de cristal à meia-noite?|Cinderela|Gata Borralheira
Com pele clara, cabelos pretos e sete amigos baixinhos, qual princesa mordeu a maçã envenenada?|Branca de Neve
Com cabelo loiro de muitos metros e presa numa torre alta, qual princesa jogava as tranças pela janela?|Rapunzel
Feito por Gepeto, aconselhado por um grilo falante, de qual boneco de madeira crescia o nariz quando mentia?|Pinóquio
Levando doces para a vovozinha pela floresta, qual menina de capa encontrou o Lobo Mau no caminho?|Chapeuzinho Vermelho|Chapeuzinho
Verde, ranzinza e morador de um pântano, qual ogro casou com Fiona e aguenta um burro falante?|Shrek
Milionário, órfão, com mordomo Alfred e uma caverna secreta, qual herói de Gotham se veste de morcego?|Batman|Bruce Wayne|Homem-Morcego
Vindo de Krypton, criado numa fazenda e jornalista de óculos, qual herói voa com um S no peito?|Superman|Super-Homem|Clark Kent
Estudante, fotógrafo de jornal e picado por um bicho radioativo, qual herói escala prédios e solta teias pelas mãos?|Homem-Aranha|Peter Parker|Spider-Man
Cientista tímido chamado Bruce Banner, exposto à radiação gama, em qual monstro verde ele se transforma quando fica com raiva?|Hulk|Incrível Hulk
Congelado por décadas, de uniforme azul e estrela no peito, qual herói da Marvel usa um escudo redondo?|Capitão América|Steve Rogers
Loiro, filho de Odin, irmão adotivo de Loki e dono do trovão, qual deus nórdico usa um martelo mágico?|Thor
Pai do Luke, de capa e capacete pretos e respiração pesada, qual é o grande vilão de Star Wars?|Darth Vader|Vader|Anakin Skywalker
Pirata cambaleante, de tranças, dreads e olhos pintados, qual capitão do Pérola Negra foi vivido por Johnny Depp?|Jack Sparrow|Capitão Jack Sparrow
Gorila gigantesco, apaixonado por uma moça loira, qual monstro do cinema subiu no Empire State e enfrentou aviões?|King Kong
De chapéu, bigodinho, bengala e sapatos enormes, qual gênio do cinema mudo criou o personagem Carlitos?|Charlie Chaplin|Chaplin
Soltando raios do alto do Olimpo, barbudo e com muitos filhos, qual é o rei dos deuses gregos?|Zeus
Com tridente na mão, comandando ondas, tempestades e terremotos, qual deus grego governa os mares?|Poseidon|Posêidon
Transformava em pedra quem olhasse para ela e foi derrotada por Perseu, qual monstro grego tinha cobras no cabelo?|Medusa
Forte, filho de Zeus e vencedor do Leão de Nemeia, qual herói grego precisou cumprir doze trabalhos?|Hércules|Héracles
Avisado por Deus sobre o dilúvio, quem construiu uma arca enorme e colocou dentro casais de animais?|Noé
Pequeno pastor, músico e futuro rei de Israel, quem derrotou o gigante Golias usando apenas uma funda?|Davi|Rei Davi
Com um beijo no rosto e trinta moedas de prata no bolso, qual discípulo traiu Jesus?|Judas|Judas Iscariotes
Mineiro de Três Corações, camisa dez do Santos e campeão mundial aos dezessete anos, quem é o Rei do Futebol?|Pelé|Edson Arantes do Nascimento
Com um corte de cabelo estranho estilo Cascão, contra a Alemanha, quem fez os gols da final da Copa de 2002?|Ronaldo|Ronaldo Fenômeno|Ronaldo Nazário|Fenômeno
Baixinho, canhoto e craque do Napoli, qual argentino fez um gol de mão contra a Inglaterra em 1986?|Diego Maradona|Maradona
Canhoto, baixinho, ídolo do Barcelona e campeão no Catar em 2022, qual é o craque argentino de camisa dez?|Lionel Messi|Messi
Vaidoso, artilheiro, nascido na ilha da Madeira e famoso pelo grito de siiim, qual craque português usa a camisa sete?|Cristiano Ronaldo|CR7|Cristiano
Alagoana, canhota e camisa dez da seleção, qual jogadora de futebol foi eleita seis vezes a melhor do mundo?|Marta|Marta Vieira da Silva
De pernas tortas, dribles impossíveis e muita alegria no Botafogo, qual ponta-direita foi bicampeão mundial em 1958 e 1962?|Garrincha|Mané Garrincha
No Mineirão lotado, em 2014, numa semifinal que ninguém esquece, qual seleção fez sete gols no Brasil?|Alemanha
Com cinco estrelas no peito e camisa amarela famosa, qual seleção ganhou mais vezes a Copa do Mundo masculina?|Brasil
Com capacete amarelo, coragem na chuva e três títulos mundiais, qual piloto brasileiro morreu em Ímola em 1994?|Ayrton Senna|Senna
Cabeludo, catarinense, tricampeão em Roland Garros e famoso por desenhar um coração no saibro, quem é esse tenista brasileiro?|Gustavo Kuerten|Guga|Guga Kuerten
Jamaicano sorridente, que comemora imitando um arqueiro ou raio, quem é o homem mais rápido do mundo?|Usain Bolt|Bolt
Americano de braços compridos, dono de vinte e três ouros olímpicos nas piscinas, qual é o maior nadador da história?|Michael Phelps|Phelps
Azul, amarelo, preto, verde e vermelho, representando os continentes unidos pelo esporte, quantos anéis tem o símbolo olímpico?|5|Cinco|5 anéis|Cinco anéis
Com saque, levantamento, bloqueio e cortada, separados por uma rede alta, quantos jogadores por time ficam em quadra no vôlei?|6|Seis|6 jogadores|Seis jogadores
Contando o goleiro, os zagueiros, o meio-campo e os atacantes, quantos jogadores cada time coloca em campo no futebol?|11|Onze|11 jogadores|Onze jogadores
Brasileiro, praticado na praia, misturando futebol com vôlei e sem usar as mãos na bola, que esporte é esse?|Futevôlei
Misturando luta, dança, música e acrobacia, criada por africanos escravizados e jogada em roda, que arte brasileira é essa?|Capoeira
Num tabuleiro com reis, rainhas, torres, bispos e peões, qual peça do xadrez anda em forma de L?|Cavalo
Dançarino de luva brilhante, criador do passo moonwalk e cantor de Thriller, quem ficou conhecido como Rei do Pop?|Michael Jackson
Quatro rapazes de Liverpool, de franjinha e terninho, atravessando uma faixa de pedestres, qual é essa banda?|The Beatles|Beatles
De bigode, voz poderosa e jaqueta amarela no palco, quem cantava Bohemian Rhapsody na banda Queen?|Freddie Mercury|Fred Mercury
De costeletas, topete e macacão branco, rebolando sem parar, quem foi chamado de Rei do Rock?|Elvis Presley|Elvis
Todo de azul e branco, distribuindo rosas no palco e cantando Emoções, quem é o Rei da música brasileira?|Roberto Carlos
Loira, gaúcha, de botas compridas e descendo de uma nave, qual apresentadora virou a Rainha dos Baixinhos?|Xuxa|Xuxa Meneghel
De terno, microfone no peito e jogando aviõezinhos de dinheiro para a plateia, qual foi o dono do SBT?|Silvio Santos|Senor Abravanel
De óculos, barba e voz grave em Brasília, quem cantava Faroeste Caboclo na banda Legião Urbana?|Renato Russo
Descabelado, genial e quase totalmente surdo no fim da vida, qual compositor alemão escreveu a Nona Sinfonia?|Ludwig van Beethoven|Beethoven
Com banquinho, pedais e oitenta e oito teclas pretas e brancas, qual instrumento enorme ocupa quase a sala inteira?|Piano
Feito com arco de madeira, arame e uma cabaça, qual instrumento comanda o ritmo da roda de capoeira?|Berimbau
Com chapéu de couro, zabumba e triângulo ao lado, qual instrumento Luiz Gonzaga tocava como ninguém?|Sanfona|Acordeão
Bigodudo, de boné vermelho, irmão do Luigi, qual encanador da Nintendo pula em tartarugas para salvar a princesa Peach?|Mario|Super Mario|Mario Bros
Velocista azul, de tênis vermelhos, colecionador de argolas douradas e inimigo do Doutor Robotnik, qual ouriço é esse?|Sonic
Amarelo, de bochechas vermelhas e rabo em forma de raio, qual pokémon viaja no ombro do Ash?|Pikachu
Redondo, amarelo, comilão e perseguido por quatro fantasmas num labirinto cheio de pontinhos, qual personagem é esse?|Pac-Man|Pacman
Cheio de blocos quadrados, picaretas, cavernas, zumbis e monstros verdes que explodem, qual jogo é esse?|Minecraft
Fundada numa garagem por Steve Jobs e amigos, com uma fruta mordida no logotipo, qual empresa criou o iPhone?|Apple
Bilionário de óculos, fã de livros e filantropia, quem fundou a Microsoft com o amigo Paul Allen?|Bill Gates|Gates
Num dormitório de Harvard, ainda estudante e de moletom, quem criou o Facebook em 2004?|Mark Zuckerberg|Zuckerberg
Barrigudo, barbudo, de roupa vermelha e trenó puxado por renas, quem entrega presentes na noite de Natal?|Papai Noel|Noel|São Nicolau
Peludo, orelhudo, saltitante e fã de cenouras, qual bicho traz ovos de chocolate para as crianças na Páscoa?|Coelho|Coelhinho|Coelho da Páscoa
Com fogueira, quadrilha, bandeirinhas, milho, paçoca e chapéu de palha, em que mês cai o dia de São João?|Junho
Mais curto que todos os outros, com 28 dias ou 29 em ano bissexto, que mês é esse?|Fevereiro
Mole, doce, enrolado na mão, coberto de granulado e disputado nas festas de aniversário, qual doce brasileiro é esse?|Brigadeiro
Servida aos sábados, com arroz, couve, farofa e laranja, qual comida brasileira leva feijão preto e carne de porco?|Feijoada
Vendido por baianas de branco, recheado com vatapá e camarão, qual bolinho é frito no azeite de dendê?|Acarajé
Com gelo, açúcar, limão espremido e cachaça, qual bebida brasileira faz sucesso com os turistas na praia?|Caipirinha
Amargo, quente, tomado na cuia com bomba e passado de mão em mão, qual é a bebida típica dos gaúchos?|Chimarrão|Mate
Redondinho, quentinho, feito com polvilho e servido com café, qual lanche mineiro conquistou o Brasil inteiro?|Pão de queijo
Roxo, gelado, vindo da Amazônia e servido na tigela com banana e granola, qual fruto é esse?|Açaí
Estoura na panela, faz barulho e acompanha qualquer filme no cinema: que comida é essa, feita de milho?|Pipoca
Verde por fora, com caroço grande e polpa cremosa, qual fruta é o ingrediente principal do guacamole?|Abacate
Pisada com os pés em tonéis antigamente e colhida em cachos, qual fruta é usada para fazer vinho?|Uva|Uvas
Grande, verde por fora, vermelha por dentro, cheia de sementes e perfeita para dias quentes: que fruta é essa?|Melancia
Tem coroa mas não é rei, tem casca espinhuda e combina com hortelã no suco: que fruta é essa?|Abacaxi|Ananás
Amarela, comprida, cheia de potássio e preferida dos macacos nos desenhos animados: que fruta é essa?|Banana
Fica pendurado na parede ou preso ao pulso, tem ponteiros e nunca deixa a gente esquecer o atraso: que objeto é esse?|Relógio
Abre quando chove, vira do avesso com vento forte e vive esquecido no ônibus: que objeto é esse?|Guarda-chuva|Sombrinha
`.trim().split('\n').map((l, id) => { const [q, ...a] = l.split('|'); return { id, q, a }; });
if (typeof module !== 'undefined') module.exports = CARDS;
