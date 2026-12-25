# VIRA O DISCO

Jogo multiplayer de linha do tempo musical para celulares, no navegador. O host mostra uma carta com QR Code, o time da vez ouve 10 segundos no Spotify e decide onde a música entra na linha do tempo. Quem fala a música e o artista certos ganha moedas, e as moedas servem para roubar cartas do adversário. O primeiro time com 10 cartas vence.

- **Aparelhos:** 1 host + TIME 1 + TIME 2. Um 4º aparelho, o **DJ**, é opcional.
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Framer Motion
- **Backend:** Cloudflare Workers, um Durable Object por sala (WebSockets) e D1 (cartas e histórico)

Projeto independente do "Quem sou eu?", que fica na raiz deste repositório: tem `package.json`, Worker e deploy próprios.

## Rodar no computador

Precisa do Node 22 ou mais novo.

```bash
cd vira-o-disco
npm install
npm run dev      # compila, cria o D1 local, grava as 400 cartas e abre em http://localhost:8787
```

A câmera só funciona em `localhost` ou HTTPS. Para testar com celulares de verdade, publique ou use um túnel HTTPS (por exemplo `npx cloudflared tunnel --url http://localhost:8787`).

## Publicar na Cloudflare

### Pela linha de comando

```bash
npx wrangler login     # ou preencha o .env (veja .env.example)
npm run deploy
```

O script compila o site, cria o banco D1 se ele não existir, aplica as migrations, grava as cartas e publica o Worker. Pode ser repetido a cada atualização. No fim, `https://SEU-ENDERECO/api/health` deve responder `{"ok":true,"cards":400}`.

### Pelo painel, ligado ao GitHub

Em **Workers & Pages → Create → Import a repository**, escolha este repositório e configure:

| Campo | Valor |
|---|---|
| Project name | `vira-o-disco` |
| Root directory | `vira-o-disco` |
| Build command | `npm ci` |
| Deploy command | `npm run deploy` |
| API token | um token com **Workers Scripts: Edit**, **D1: Edit** e **Account Settings: Read** |

Se o deploy parar na etapa do D1, o token não tem a permissão **D1: Edit**.

### Domínio próprio

Defina `CUSTOM_DOMAIN=jogo.seudominio.com.br` no `.env` (ou nas variáveis de build do painel) e publique de novo. O domínio precisa estar na mesma conta. O HTTPS é automático.

## Como se joga

1. O host toca em **CRIAR PARTIDA** e mostra o QR Code. Cada time escaneia e escolhe a vaga; um time ocupado fica bloqueado.
2. O host inicia a partida e a rodada. O servidor sorteia a carta.
3. O time da vez (ou o DJ) escaneia a carta. Aparece **VIRE O CELULAR!** e o Spotify abre.
4. Depois de 10 segundos, o time fala em voz alta a música e o artista e escolhe a posição.
5. O adversário vê a posição provisória e pode **APOSTAR E ROUBAR**. A posição só pode ser confirmada 8 segundos depois da última mudança, para dar tempo de apostar.
6. O host marca se o time acertou música e artista (vale 1 moeda) e revela a carta. A posição, a aposta e quem leva a carta são decididas pelo servidor.

Decisões para os casos que as regras não cobriam:

- **Anos iguais** valem dos dois lados da carta.
- **Carta inicial:** cada time começa com uma carta aberta, que conta para as 10. Assim toda jogada pode ser errada e apostada, desde a primeira.
- **Quem tem moeda pode apostar** a qualquer momento da jogada adversária, até a posição ser confirmada.
- **A aposta é secreta** para o time da vez até a revelação. O host sempre a vê.
- **Trocar carta** (faixa que não toca) devolve a aposta e mantém a vez.
- **Cartas não se repetem por 5 partidas seguidas** do mesmo celular host, mesmo em salas novas. Para mudar: `NO_REPEAT_MATCHES` em `src/shared/types.ts`. Limpar os dados do navegador do host zera essa memória.
- Na **nova partida**, o outro time começa.

O celular dos times foi desenhado para ficar **deitado**. Em pé, o jogo pede para girar, mas deixa continuar.

## Spotify: o que esperar

O jogo só abre o link oficial da faixa; quem toca é o Spotify. Um site não consegue contornar estes limites:

- **Início e pausa:** o Spotify pode abrir a faixa sem dar play, e o jogo não consegue pausar. O cronômetro é do jogo: ao fim dos 10 s o host ouve um sinal, e quem está com o Spotify pausa.
- **Volta ao jogo:** é manual, trocando de aplicativo. Ao voltar com o tempo esgotado, a tela da jogada abre sozinha; também há o botão **VOLTAR AO JOGO**.
- **O Spotify mostra o nome da música.** Por isso a tela fica para baixo. Com o DJ, os times nem chegam perto dessa tela.
- **Conta grátis:** o aplicativo pode tocar em ordem aleatória. O navegador sem login toca uma prévia, ou nada.
- **Se não tocar:** repetir (2 vezes por rodada), tocar no aparelho do host ou trocar a carta.

Cada aparelho leitor escolhe na sala se abre o Spotify pelo aplicativo ou pelo navegador.

## Cartas

As 400 cartas estão em [`data/cards.json`](data/cards.json). O QR Code de cada uma é gerado a partir de `spotifyUrl`.

**De onde vieram os dados.** A lista foi escolhida à mão. Os IDs das faixas vieram de um dataset público de metadados do Spotify no Hugging Face (`GildasLeDrogoff/spotify-huge-track-analysis-dataset`), casando título e artista. Os anos foram comparados com a data do álbum, o Wikidata e, nos casos em dúvida, o MusicBrainz; músicas com ano duvidoso ficaram fora. Vale o ano em que a gravação foi lançada pela primeira vez, seja em single ou álbum. O link pode apontar para uma coletânea ou remasterização da mesma gravação.

```bash
npm run cards:validate          # campos, duplicatas, links e leitura de cada QR Code
npm run cards:validate:online   # também confere cada faixa no oEmbed oficial do Spotify
```

A checagem confirma que a faixa existe, mas não se ela está liberada no seu país.

**Adicionar cartas:** acrescente uma linha ao JSON com `id` e `number` novos (e um `genre` da lista em `scripts/lib.mjs`), rode a validação e depois `npm run db:seed:local` ou `npm run deploy`. Cartas removidas do JSON são desativadas no banco, sem apagar o histórico.

## Segurança

- Todas as regras rodam no servidor (`src/worker/game.ts`). O navegador só envia intenções, como "posição 2"; anos, moedas e resultados nunca vêm dele.
- Cada aparelho recebe um estado diferente (`viewFor`). A carta não é enviada aos times antes da revelação; só o aparelho leitor recebe o link, depois de escanear.
- O QR escaneado precisa ser o da carta da rodada.
- Cada vaga tem um token secreto. O host tem sessão exclusiva e pode liberar uma vaga perdida em **Sala**, sem perder cartas nem moedas.
- O estado é gravado no Durable Object a cada ação. Quem recarrega a página ou perde a conexão volta ao mesmo ponto. Salas paradas por 24 h são apagadas.
- O navegador guarda só o token da vaga, a preferência do Spotify e um identificador anônimo do aparelho.

Quem escaneia recebe o link da faixa e pode olhar a resposta no Spotify, como no jogo de tabuleiro. O DJ evita isso.

## Testes

```bash
npm test             # regras do jogo
npm run typecheck
npm run test:e2e     # três navegadores e o runtime da Cloudflare; precisa do Playwright
```

O teste E2E joga pela interface com três sessões separadas (lendo o QR da tela do host por uma câmera virtual), joga outra partida até 10 cartas pelo protocolo, com DJ e reconexão, e confere a regra de não repetição em 7 partidas. O Spotify é substituído por uma página vazia no teste: a reprodução real precisa ser conferida em celulares.

## Estrutura

```
data/cards.json      as 400 cartas
migrations/          esquema do D1
scripts/             seed, validação, deploy e teste E2E
src/shared/types.ts  tipos, protocolo e constantes do jogo
src/worker/          Worker, sala (Durable Object) e regras
src/client/          telas do host, dos times e do DJ
test/                testes das regras
```
