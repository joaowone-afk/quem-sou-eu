# Resposta Sem Pergunta

Jogo de tabuleiro para 2 a 8 jogadores no mesmo aparelho. HTML, CSS e JavaScript puros: abra `index.html` no navegador, sem instalar nada.

Uma pergunta fica escondida em cartas viradas. Na sua vez, o jogador toca em uma carta, vê a palavra e dá **um** palpite na resposta. Se errar, a vez passa. Quem acerta avança uma casa por palavra ainda escondida.

| Arquivo | Conteúdo |
| --- | --- |
| `cards.js` | Perguntas e respostas aceitas, uma por linha |
| `engine.js` | Regras: turnos, conferência, pontuação e vitória (sem tela) |
| `app.js` | Telas, tabuleiro, som e gravação no aparelho |

## Decisões que as regras não definiam

- Cada rodada começa com o jogador seguinte ao que começou a anterior.
- É preciso revelar uma palavra antes do palpite; quem não tem ideia pode passar a vez.
- Com a frase toda à mostra, ela vale 0 casas: dá para dar o palpite, passar a vez ou ver a resposta e trocar de frase.
- A resposta perdoa um erro de digitação a partir de 6 letras e dois a partir de 11, nunca em números.

## Testes

```bash
node --test resposta-sem-pergunta/test/engine.test.js   # regras e 500 partidas simuladas
node resposta-sem-pergunta/test/ui.test.js              # partidas no navegador (requer Playwright)
```
