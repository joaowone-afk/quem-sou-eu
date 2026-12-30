# Mímica & Ação

Jogo de tabuleiro de mímica para 2 a 6 equipes no mesmo aparelho. HTML, CSS e JavaScript puros: abra `index.html` no navegador, sem instalar nada.

| Arquivo | Conteúdo |
| --- | --- |
| `cards.js` | 540 cartas: 5 categorias × 3 níveis × 36 |
| `engine.js` | Regras: turnos, baralhos, avanço, casas especiais, tempo e vitória (sem tela) |
| `art.js` | Desenhos em SVG |
| `app.js` | Telas, animações, som, cronômetro e gravação no aparelho |

## Avanço

Carta fácil 3 casas, média 4, difícil 6. Acertar na primeira metade do tempo vale +1. A Casa Turbo vale +2.

## Testes

```bash
node --test mimica-e-acao/test/engine.test.js   # 900 partidas simuladas
node mimica-e-acao/test/ui.test.js              # partidas no navegador (requer Playwright)
```
