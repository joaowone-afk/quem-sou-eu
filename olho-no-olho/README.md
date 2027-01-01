# 👀 OLHO NO OLHO

Jogo de dedução para dois: cada pessoa recebe um personagem secreto entre 24 e precisa descobrir o do rival com perguntas de **sim** ou **não**. Personagens e desenhos são originais (SVG gerado a partir das características).

## Como jogar

Abra o arquivo [`olho-no-olho.html`](olho-no-olho.html) no navegador. Não precisa de internet nem de instalar nada.

**Com dois aparelhos** (página no Claude, precisa de internet): um escolhe Jogador 1 e o outro Jogador 2, e a partida fica sincronizada. **Em um aparelho só** (funciona offline): no começo cada um vê o próprio personagem. Na sua vez, faça uma pergunta de sim ou não **em voz alta**, ouça a resposta, toque nas cartas para abaixar quem não pode ser e toque em **Passar o celular**. Quando souber quem é, use **Dar palpite** (errar perde a partida). Uma tela neutra aparece entre as vezes.

Fechar ou recarregar a página recomeça o jogo.

## Desenvolvimento

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # regras e personagens
npm run build      # gera olho-no-olho.html
npm run test:e2e   # depois do build (usa o Playwright instalado na máquina)
```

## Estrutura

- `src/shared/` — personagens e regras
- `src/client/` — telas em React
