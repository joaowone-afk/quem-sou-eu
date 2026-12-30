# Resposta Sem Pergunta

Jogo de tabuleiro para 2 a 8 jogadores no mesmo aparelho. HTML, CSS e JavaScript puros: abra `index.html` no navegador, sem instalar nada.

Uma pergunta fica escondida em espaços numerados. Na sua vez, o jogador tenta **uma** palavra e pode arriscar **uma** resposta final. Quem acerta a resposta avança `palavras da frase − posições usadas` casas.

| Arquivo | Conteúdo |
| --- | --- |
| `cards.js` | Perguntas e respostas aceitas, uma por linha |
| `engine.js` | Regras: turnos, conferência, pontuação e vitória (sem tela) |
| `app.js` | Telas, tabuleiro, som e gravação no aparelho |

## Decisões que as regras não definiam

- Cada rodada começa com o jogador seguinte ao que começou a anterior.
- Com todas as posições usadas, a frase vale 0 casas: dá para arriscar a resposta, passar a vez ou revelar e trocar de frase.
- A palavra precisa ser exata, sem contar acentos e maiúsculas. A resposta final perdoa um erro de digitação a partir de 6 letras e dois a partir de 11, nunca em números.

## Testes

```bash
node --test resposta-sem-pergunta/test/engine.test.js   # regras e 500 partidas simuladas
node resposta-sem-pergunta/test/ui.test.js              # partidas no navegador (requer Playwright)
```
