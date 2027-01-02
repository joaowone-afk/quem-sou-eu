# Rotas & Destinos

Jogo de tabuleiro digital de ferrovias para 2 a 5 jogadores (pessoas no mesmo aparelho e/ou bots). Nome, mapa, arte e sons são originais.

![Tabuleiro no computador](docs/computador.png)

## Rodar

```bash
npm install
npm run dev        # desenvolvimento
npm run build      # gera dist/index.html: um arquivo só, abre até sem internet
```

Para publicar, hospede `dist/index.html` em qualquer serviço de site estático. Não há servidor.

## Regras

- **Por turno, uma ação:** comprar até 2 cartas, conquistar 1 rota ou comprar objetivos.
- **Cartas:** 12 de cada uma das 8 cores e 14 locomotivas. Cada jogador começa com 4. Locomotiva aberta gasta o turno inteiro; 3 abertas trocam a mesa.
- **Rotas duplas:** ninguém ocupa as duas vias; com 2 ou 3 jogadores a segunda via fecha.
- **Objetivos:** 3 no início (fica com 2 ou mais); depois, 3 por compra (fica com 1 ou mais). Valem a menor distância em espaços entre as cidades.
- **Fim:** quem termina o turno com 2 vagões ou menos ativa a última rodada; todos jogam mais uma vez, inclusive essa pessoa.
- **Maior sequência:** +10, para todos os empatados. Desempate da partida: mais objetivos cumpridos, depois maior sequência.
- **Sem jogadas possíveis:** só então dá para passar a vez; se todos passarem em seguida, a partida termina.

## Código

| Pasta | Conteúdo |
|---|---|
| `src/game/` | Regras puras, sem interface: `map` (42 cidades, rotas), `tickets` (48 objetivos), `engine` (`applyAction` valida e aplica toda jogada), `graph` (conexões, maior sequência), `bot` |
| `src/ui/` | Interface React: `Board`, `terrain`, `panels`, `Game`, `Menu`, `Final`, `sound`, `storage` |
| `test/` | Testes das regras e 100 partidas completas entre bots, conferindo cartas, vagões, pontos e objetivos |
| `scripts/e2e.mjs` | Partidas jogadas pela interface em computador, tablet, celular em pé e deitado |

```bash
npm test
npm run build && npm run test:e2e    # precisa do Playwright com Chromium; ONLY=celular roda só um formato
```

Os bots usam apenas o que uma pessoa veria: a própria mão e objetivos, o tabuleiro, a mesa e os vagões de cada um.
