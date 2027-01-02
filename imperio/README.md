# IMPÉRIO: O Jogo dos Milionários

Jogo de tabuleiro imobiliário em 3D para 2 a 6 jogadores, contra a IA (fácil, normal ou difícil) ou com amigos no mesmo aparelho. Compre, construa, negocie, participe de leilões e leve os rivais à falência.

Nomes, tabuleiro, cartas, personagens, modelos 3D e sons são originais. Não há imagens nem áudios externos.

![Tabuleiro](docs/jogo.png)

## Rodar

Requer Node.js 20 ou mais novo.

```bash
cd imperio
npm install
npm run dev        # http://localhost:5173
npm run build      # site estático em dist/ (qualquer hospedagem estática serve)
npm run build:single  # um único HTML em dist-single/
```

## Testes

```bash
npm test           # regras, finanças e 120 partidas completas de IA com conferência do caixa
npm run build && npm run test:e2e   # joga pela interface no Chromium (requer Playwright)
npm run simulate -- 200 30          # equilíbrio da IA: 200 partidas de até 30 rodadas
```

## Organização

| Pasta | Conteúdo |
| --- | --- |
| `src/engine` | Regras em JavaScript puro, sem interface. `apply(estado, ação)` devolve o novo estado ou lança `GameError` |
| `src/engine/rules.js`, `board.js`, `cards.js` | Valores da economia, casas e cartas: edite aqui para rebalancear |
| `src/engine/ai.js` | `decide(estado)` devolve a próxima ação do computador |
| `src/board` | Tabuleiro 3D (Three.js) e versão plana para aparelhos sem WebGL |
| `src/ui` | Telas, painéis e diálogos em React. `useGame.js` liga motor, animações, IA e salvamento |
| `src/audio` | Efeitos sonoros sintetizados com Web Audio |

Todo dinheiro passa por uma única função (`transfer`), e os testes conferem a cada ação que a soma dos saldos é igual ao que o banco colocou em jogo.

## Limitações

- O modo com amigos é no mesmo aparelho, em revezamento. Não há partida online.
- O progresso fica salvo no navegador (`localStorage`), uma partida por vez.
