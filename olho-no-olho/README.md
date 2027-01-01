# 👀 OLHO NO OLHO

Jogo de dedução para dois: cada pessoa recebe um personagem secreto entre 24 e precisa descobrir o do rival com perguntas de **sim** ou **não**. Personagens e desenhos são originais (SVG gerado a partir das características).

## Como jogar

- **Com um amigo:** crie a sala e envie o link (ou o código de 5 letras). Cada um joga no próprio aparelho.
- **Contra o computador:** nível fácil (pergunta ao acaso) ou difícil (divide os suspeitos ao meio).

Na sua vez, faça **uma pergunta** ou **dê um palpite**. O jogo responde sozinho, então ninguém erra nem mente. Toque nas cartas para abaixar quem não pode ser, ou use **Abaixar ⤵** para o jogo fazer isso. Palpite errado perde a partida.

## Rodando

```bash
npm install
npm run dev        # http://localhost:8787
npm test           # regras, personagens e computador
npm run test:e2e   # com o `npm run dev` rodando (usa o Playwright instalado na máquina)
npm run deploy     # Cloudflare Workers (precisa de `npx wrangler login`)
```

## Estrutura

- `src/shared/` — personagens, perguntas, regras e o computador
- `src/worker/` — uma sala por Durable Object; o personagem do rival só sai do servidor no fim
- `src/client/` — telas em React
