# 🎭 QUEM SOU EU?

> Este repositório também tem o **[VIRA O DISCO](vira-o-disco/)**, um jogo de linha do tempo musical com deploy próprio.
>
> E o **[ROTAS & DESTINOS](rotas-e-destinos/)**, um jogo de tabuleiro de ferrovias para 2 a 5 jogadores no mesmo aparelho ou contra bots.

Jogo de festa **multiplayer online e em tempo real** para celulares. Uma pessoa cria a sala (HOST), compartilha o **link** ou o **QR Code**, e cada amigo entra pelo próprio celular. Cada jogador recebe um personagem secreto, coloca o celular na testa e faz perguntas de **SIM** ou **NÃO** até descobrir quem é.

- **Frontend:** React 18 + TypeScript + Tailwind CSS 4 (Vite)
- **Backend:** servidor autoritativo em TypeScript com WebSocket (salas, turnos, cronômetros e pontuação), que roda em **Cloudflare Workers + Durable Objects** (grátis, sem cartão) ou em **Node.js**
- **Banco:** 335 personagens em JSON (12 categorias) + PostgreSQL/Supabase **opcional** para o histórico de partidas
- **Áudio:** Web Audio API (sem arquivos externos)

<p align="center">
  <img src="docs/screenshots/home.png" width="160" alt="Menu" />
  <img src="docs/screenshots/sala-host.png" width="160" alt="Sala do HOST" />
  <img src="docs/screenshots/apresentacao.png" width="160" alt="Apresentação" />
  <img src="docs/screenshots/revelacao.png" width="160" alt="Revelação" />
  <img src="docs/screenshots/turno.png" width="160" alt="Turno" />
  <img src="docs/screenshots/responder.png" width="160" alt="Responder" />
</p>

---

## Sumário

1. [Rodando localmente](#1-rodando-localmente)
2. [Jogando com celulares na mesma rede](#2-jogando-com-celulares-na-mesma-rede-wi-fi)
3. [Deploy (site público)](#3-deploy-site-público)
4. [Como o jogo funciona](#4-como-o-jogo-funciona)
5. [Arquitetura e segurança](#5-arquitetura-e-segurança-dos-personagens)
6. [Banco de personagens](#6-banco-de-personagens)
7. [Testes](#7-testes)
8. [Estrutura de pastas](#8-estrutura-de-pastas)
9. [Limitações conhecidas](#9-limitações-conhecidas)

---

## 1. Rodando localmente

Requisitos: **Node.js 20+** (recomendado 22).

```bash
npm install          # instala frontend e backend (npm workspaces)
npm run dev          # backend em :3001 + frontend em :5173 (com hot reload)
```

Abra http://localhost:5173.

Modo produção (um único servidor entrega o site e o WebSocket):

```bash
npm run build
npm start            # http://localhost:3001
```

## 2. Jogando com celulares na mesma rede Wi-Fi

Com `npm run dev` rodando, o Vite já escuta na rede. Descubra o IP do computador (`ipconfig` no Windows, `ifconfig`/`ip a` no macOS/Linux) e abra `http://SEU-IP:5173` nos celulares. O link de convite e o QR Code usam esse endereço automaticamente.

> ⚠️ Alguns recursos exigem **HTTPS** em celulares (tela sempre ligada, compartilhamento nativo, área de transferência). Em rede local eles podem não funcionar; o jogo funciona normalmente, e no deploy (HTTPS) tudo funciona.

## 3. Deploy (site público)

### Opção A — Cloudflare Workers (recomendada: grátis e **sem cartão de crédito**)

Cada sala vira um *Durable Object* (um "mini-servidor" por sala) e o site é servido pela própria Cloudflare. O plano grátis cobre com folga o uso de festas e grupos de amigos.

**Pelo painel (dá para fazer no celular):**

1. Crie uma conta grátis em https://dash.cloudflare.com/sign-up e confirme o e-mail.
2. No painel: **Compute (Workers) → Workers & Pages → Create → Import a repository**.
3. Conecte o GitHub e escolha este repositório.
4. Configure:
   - **Build command:** `npm ci && npm run build -w client`
   - **Deploy command:** `npx wrangler deploy`
5. **Deploy.** O endereço fica `https://quem-sou-eu.SEU-SUBDOMINIO.workers.dev`. Cada `git push` publica de novo automaticamente.

**Pela linha de comando:**

```bash
npx wrangler login     # ou defina CLOUDFLARE_API_TOKEN
npm run build -w client
npm run deploy:cf
```

Toda a configuração está em [`wrangler.toml`](wrangler.toml). Para testar localmente no mesmo motor da Cloudflare: `npm run dev:cf` (http://localhost:8787).

### Opção B — Render (pede cartão para verificação)

No [Render](https://render.com): **New → Web Service**, Build `npm ci && npm run build`, Start `npm start`, Instance Type **Free**, Health check `/health`. (Ou **New → Blueprint** com o `render.yaml`.) O Render pede um cartão para verificar a conta, mesmo no plano grátis.

### Opção C — Railway / Fly.io / qualquer VPS (Docker)

```bash
docker build -t quem-sou-eu .
docker run -p 3001:3001 -e PORT=3001 quem-sou-eu
```

### Opção D — Frontend na Vercel + backend separado

Faça o deploy do backend (A, B ou C), e na Vercel use **Root Directory = `client`** com `VITE_SERVER_URL=https://endereco-do-backend`. No backend Node, defina `CLIENT_ORIGIN=https://seu-projeto.vercel.app`.

### Histórico com Supabase / PostgreSQL (opcional)

Somente no servidor Node: defina `DATABASE_URL` (Supabase: *Project Settings → Database → Connection string → URI*). A tabela `matches` é criada automaticamente e cada partida finalizada é gravada com a classificação completa. Sem `DATABASE_URL` o jogo funciona normalmente; as salas vivem na memória do servidor, que é o adequado para tempo real.

Todas as variáveis estão documentadas em [`.env.example`](.env.example).

## 4. Como o jogo funciona

| Etapa | O que acontece | Quem controla |
|---|---|---|
| **Sala** | HOST vê os jogadores, renomeia, remove, arrasta para definir a ordem (ou usa ▲▼ / 🔀), escolhe categorias e regras. Código, link, botão copiar/compartilhar e QR Code. | HOST |
| **Iniciar** | Só com ≥ 2 jogadores. Servidor sorteia personagens únicos das categorias escolhidas. | HOST |
| **PREPARE-SE!** | 5 s com bipe a cada segundo, "Coloque o celular na testa!" em todos os celulares ao mesmo tempo. | Servidor |
| **Apresentação** | 10 s: todos com o celular na testa; cada celular mostra **o próprio personagem** em letras gigantes para os outros lerem. Bipe por segundo; ao final, 🔔 sininho + "PODE OLHAR O CELULAR!". | Servidor |
| **Troca de personagem** | Logo depois da apresentação. Se o grupo achar que alguém não conhece quem está na testa dele, essa pessoa toca **🔄 TROCAR MEU PERSONAGEM** no próprio celular: sorteia outro (sem repetir), 4 s "COLOQUE O CELULAR NA TESTA!" e o novo nome aparece por 5 s só no celular dela, para os outros lerem. Uma troca por vez, quantas forem precisas. O HOST toca **COMEÇAR AS PERGUNTAS**. | Próprio jogador / HOST |
| **É A SUA VEZ!** | **Só na 1ª rodada de cada jogador:** o jogador da vez toca **REVELAR** → 5 s "COLOQUE O CELULAR NA TESTA!" → nome em letras gigantes (alto contraste) por 5 s **só no celular dele**, para os outros lerem na testa → some sozinho. | Jogador da vez + servidor |
| **Pergunta** | O jogador da vez faz **uma** pergunta em voz alta, os outros respondem em voz alta e ele marca **SIM** ou **NÃO** (botões já na tela). A vez passa para o próximo da ordem, em rodízio. Todos veem a última resposta. | Jogador da vez |
| **2ª rodada em diante** | A vez já começa direto na tela da pergunta (SIM/NÃO), sem precisar levar o celular à testa. Quem esqueceu o personagem usa **CONFERIR**. | Servidor |
| **CONFERIR** | Repete a sequência de 5 s + 5 s de revelação, apenas no próprio celular. | Jogador da vez |
| **ACERTEI!** | Confirmação "VOCÊ DESCOBRIU QUEM É?" → **SIM, ACERTEI!** ou **VOLTAR AO JOGO**. Ao confirmar, registra a posição e o jogador sai do rodízio. A partida acaba quando todos acertam. | Jogador da vez |
| **FIM DE JOGO!** | Classificação pela ordem de acerto: posição, nome, personagem, tempo total nas suas vezes, nº de perguntas e de conferências. **JOGAR NOVAMENTE** (HOST, mantém jogadores e permite reorganizar; personagens novos), **VOLTAR AO MENU**, **COMPARTILHAR RESULTADO**. | — |

**Regras aplicadas pelo servidor:** só o HOST inicia, reordena, renomeia ou remove; um turno por vez; CONFERIR/REVELAR/ACERTEI só no próprio turno; não é possível pular o turno sem ACERTEI; quem não é da vez não avança a partida; entrada com a partida em andamento só se o HOST liberar (o novo jogador vai para o fim da fila); personagens nunca se repetem na partida (e o sorteio evita os das partidas anteriores da mesma sala).

**HOST desconectado:** a sala mostra um aviso e aguarda 30 s (`HOST_GRACE_MS`). Se ele não voltar, a função passa para o próximo jogador conectado na ordem. O HOST também pode transferir a função manualmente.

**Jogador da vez desconectado:** a partida espera ele voltar. Se ele não for voltar, o HOST pode removê-lo e o turno passa ao próximo.

**Telas na horizontal:** preparação, apresentação, "É A SUA VEZ!", contagem e revelação usam um palco em paisagem. No Android em tela cheia (botão ⛶) o jogo trava a orientação; quando o navegador não permite (ex.: iPhone), o conteúdo é **girado 90° via CSS** e aparece "↻ Vire o celular de lado". Assim funciona mesmo com a rotação automática travada. Menu e sala funcionam em pé.

**Extras:** tela sempre ligada durante a partida (Wake Lock), vibração na sua vez, botão de som 🔊/🔇 (salvo no aparelho), relógio sincronizado com o servidor.

## 5. Arquitetura e segurança dos personagens

```
 Celular A ─┐                         ┌──────────────────────────────┐
 Celular B ─┼── WebSocket (wss) ───▶ │  Cloudflare DO ou Node.js     │
 Celular C ─┘   estado personalizado  │  Room: fases, turnos, timers  │──▶ PostgreSQL (opcional)
                por jogador           │  viewFor(jogador)             │
                                      └──────────────────────────────┘
```

- **Servidor autoritativo:** todas as ações (`turn:reveal`, `turn:check`, `turn:ask`, `turn:answer`, `turn:guessed`, `host:*`) são validadas em `server/src/room.ts`. Ações fora de hora, de quem não é da vez ou não é HOST são rejeitadas. Isso também protege contra clique duplo (e o cliente bloqueia o botão até a resposta).
- **Os cronômetros são do servidor:** ele agenda as transições (5 s, 10 s, 5 s + 5 s) e envia o horário de término. Os celulares sincronizam o relógio com o servidor (`time:sync`, estilo NTP), então todos contam juntos mesmo com relógios diferentes. Os bipes seguem esse cronômetro.
- **Estado personalizado:** `Room.viewFor(jogadorId)` monta um estado diferente para cada celular. O personagem de um jogador:
  - só chega ao próprio celular nos momentos em que ele está **na testa**: a apresentação de 10 s, a revelação de 5 s (REVELAR/CONFERIR) e a revelação depois de uma TROCA, além de depois que ele acerta e no fim de jogo;
  - nunca aparece no celular dos outros durante a vez daquele jogador (só na testa dele, para não correr o risco de ele ver de relance na tela de alguém); chega aos outros só depois que ele acerta e no fim.
  - Não depende de CSS/JS para esconder: o dado simplesmente não chega ao aparelho. Os testes conferem isso em todos os estados recebidos.
- **Sessão e reconexão:** ao entrar, cada jogador recebe `playerId` + `token` secreto (salvos no `localStorage`). Se a internet cair, o cliente reconecta sozinho (com ping/pong para detectar quedas silenciosas) e chama `room:resume`; o servidor devolve o estado atual (inclusive no meio de uma revelação). Recarregar a página também retoma a sessão. Se a mesma sessão abrir em outra aba, a anterior é desconectada.

## 6. Banco de personagens

Arquivo: [`server/data/characters.json`](server/data/characters.json): **335 personagens em 12 categorias**.

| Categoria | Qtde | | Categoria | Qtde |
|---|---|---|---|---|
| 🇧🇷 Celebridades brasileiras | 27 | | 🎬 Atores e atrizes | 28 |
| 🌎 Celebridades internacionais | 26 | | 📺 Desenhos animados | 29 |
| 🎤 Cantores e músicos | 31 | | 🍿 Personagens de filmes | 30 |
| 📼 Séries e novelas | 27 | | 🎮 Videogames | 27 |
| ⚽ Jogadores de futebol | 27 | | 📜 Personalidades históricas | 28 |
| 📱 Influenciadores e youtubers | 26 | | 🦸 Super-heróis e vilões | 29 |

**Para adicionar personagens:** inclua nomes em `items` de qualquer categoria. **Para criar uma categoria:** adicione um objeto `{ "id", "name", "emoji", "items": [] }`. Nomes duplicados (ignorando acentos/maiúsculas) são descartados com aviso no log. Reinicie o servidor depois de editar. Também é possível apontar outro arquivo com `CHARACTERS_FILE`.

## 7. Testes

```bash
npm test             # integração do servidor: vários clientes WebSocket reais (cronômetros acelerados)
npm run build && npm run test:e2e   # ponta a ponta: 3 navegadores (Pixel 7, iPhone 13, iPhone SE) jogando uma partida
# o mesmo teste no motor da Cloudflare:
npx wrangler dev --var TIME_SCALE:0.5 &  E2E_BASE=http://127.0.0.1:8787 npm run test:e2e
```

O que é verificado automaticamente:

- criação de sala; entrada por **link** e por **código**; QR Code exibido;
- HOST renomeia, arrasta (toque real) e usa ▲▼ para ordenar; não-HOST não consegue;
- início sincronizado (mesmo horário de término em todos); PREPARE-SE com bipes;
- apresentação de 10 s: cada celular mostra o próprio personagem (e nenhum dos outros); sininho ao final; personagens únicos;
- **nenhum estado recebido contém o próprio personagem fora da revelação autorizada** (o HTML do jogador da vez também é inspecionado);
- REVELAR / CONFERIR: contagem → revelação de exatamente 5 s só no próprio celular → some;
- vez: o próprio jogador marca SIM/NÃO, a vez passa em rodízio, todos veem a última resposta; ninguém fora da vez consegue responder;
- ACERTEI (com VOLTAR AO JOGO), passagem automática de turno, comemoração e sons;
- queda de internet (modo offline) e recuperação; recarregar a página no meio do turno;
- HOST cai e volta; HOST não volta → função transferida;
- entrada no meio da partida só com autorização; remover jogador da vez passa o turno;
- classificação final pela ordem de conclusão; JOGAR NOVAMENTE mantém jogadores e sorteia personagens novos.

> Os testes rodam no Chromium com emulação de celulares. Antes de um evento, vale uma rodada rápida em aparelhos reais (Safari no iPhone e Chrome no Android). Veja o roteiro abaixo.

**Roteiro manual em aparelhos reais (5 min):** criar sala no Android → entrar pelo QR Code no iPhone → entrar por código em um terceiro aparelho → reordenar arrastando → iniciar → conferir bipes e a apresentação → REVELAR com o iPhone na testa (rotação travada) → perguntar e responder → desligar o Wi-Fi de um aparelho por 10 s e religar → ACERTEI em todos → compartilhar resultado.

## 8. Estrutura de pastas

```
quem-sou-eu/
├── shared/protocol.ts          # tipos e eventos compartilhados cliente ↔ servidor
├── server/
│   ├── data/characters.json    # banco de personagens (editável)
│   ├── src/index.ts            # inicialização do servidor Node (porta, banco)
│   ├── src/app.ts              # servidor Node: HTTP estático, /api/rooms, WebSocket /ws/CODIGO
│   ├── src/worker.ts           # versão Cloudflare Workers + Durable Objects
│   ├── src/hub.ts              # conexões de uma sala ↔ regras (usado pelos dois servidores)
│   ├── src/room.ts             # regras do jogo, fases, turnos, timers, visão por jogador
│   ├── src/characters.ts       # carregamento e sorteio dos personagens
│   ├── src/db.ts               # histórico opcional em PostgreSQL/Supabase
│   └── test/game.test.ts       # testes de integração multi-cliente
├── client/
│   ├── src/lib/conn.ts         # WebSocket com reconexão automática e ping/pong
│   ├── src/lib/game.tsx        # sessão, retomada, ações (anti-clique duplo)
│   ├── src/lib/clock.ts        # sincronização de relógio com o servidor
│   ├── src/lib/audio.ts        # efeitos sonoros (Web Audio API)
│   ├── src/lib/device.ts       # orientação, tela cheia, wake lock, vibração
│   ├── src/components/Stage.tsx# palco horizontal (com rotação automática)
│   └── src/screens/            # Home, Lobby, Intro (prepare/apresentação), Turn, Finished
├── scripts/e2e.cjs             # teste ponta a ponta com 3 navegadores
├── wrangler.toml · Dockerfile · render.yaml · client/vercel.json · .env.example
```

## 9. Limitações conhecidas

- **iPhone no modo silencioso:** o iOS silencia o Web Audio quando a chave lateral está no silencioso. Os bipes voltam ao desativar o modo silencioso.
- **Travar orientação:** só o Chrome/Android em tela cheia permite travar em paisagem. Nos demais navegadores usamos a rotação via CSS e a orientação "Vire o celular de lado".
- **Salas em memória:** se o servidor reiniciar (novo deploy), as salas em andamento se perdem e os jogadores voltam ao menu com um aviso. Na Cloudflare, uma sala sem ninguém conectado é desligada após alguns segundos (e a partida dela termina).
- **Limites do plano grátis da Cloudflare:** 100 mil requisições e ~13 mil GB·s de Durable Objects por dia — sobra para dezenas de partidas por dia. Se o limite estourar, o jogo para até o dia seguinte (00:00 UTC); não há cobrança.
- A validação do "ACERTEI" é feita pelos próprios jogadores (como no jogo presencial), conforme especificado.
