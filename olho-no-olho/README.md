# 👀 OLHO NO OLHO

Jogo de dedução para dois: cada pessoa recebe um personagem secreto entre 24 e precisa descobrir o do rival com perguntas de **sim** ou **não**. Personagens e desenhos são originais (SVG gerado a partir das características).

## Como jogar

Abra o arquivo [`olho-no-olho.html`](olho-no-olho.html) no navegador. Não precisa de internet nem de instalar nada.

- **Dois jogadores, um celular:** uma tela neutra aparece entre os turnos para o outro não ver seu personagem nem suas cartas.
- **Contra o computador:** nível fácil (pergunta ao acaso) ou difícil (divide os suspeitos ao meio).

Na sua vez, faça **uma pergunta** ou **dê um palpite**. O jogo responde sozinho, então ninguém erra nem mente. Toque nas cartas para abaixar quem não pode ser, ou use **Abaixar ⤵** para o jogo fazer isso. Palpite errado perde a partida.

Fechar ou recarregar a página recomeça o jogo.

## Desenvolvimento

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # regras, personagens e computador
npm run build      # gera olho-no-olho.html
npm run test:e2e   # depois do build (usa o Playwright instalado na máquina)
```

## Estrutura

- `src/shared/` — personagens, perguntas, regras e o computador
- `src/client/` — telas em React
