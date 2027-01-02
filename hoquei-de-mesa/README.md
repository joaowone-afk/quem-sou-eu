# Hóquei de mesa

Jogo de air hockey de parque de diversões, para o navegador. Contra o computador (3 níveis) ou a dois na mesma tela. HTML, CSS e JavaScript puros, sem instalação nem build: abra `index.html`.

## Controles

| | Celular / tablet | Computador |
|---|---|---|
| Azul | dedo na metade azul | mouse ou WASD |
| Rosa (a dois) | dedo na metade rosa | setas |

Contra o computador, as setas também movem o azul. `P` ou `Esc` pausa.

## Física (`fisica.js`)

Unidades reais (mesa de 1 m de largura, com o comprimento adaptado ao formato da tela, e disco de 30 g), em passos fixos de 1 ms:

- **Colchão de ar:** atrito seco mínimo, viscosidade, arrasto do ar e um sopro levemente irregular dos furos.
- **Batidas:** impulso com massa dos dois corpos; batidas fortes dissipam mais energia.
- **Giro:** o atrito no contato faz o disco girar, e o giro muda o ângulo de saída na tabela.
- **Rebatedor:** o de quem joga chega ao dedo no mesmo quadro, sem atraso; a velocidade da mão define a força do chute. O do robô tem massa e sente o tranco.
- **Trave:** o disco bate na quina do gol e pode voltar.

`robo.js` é o adversário: só move a própria mão, com atraso de reação, velocidade e pontaria limitados por nível.

## Desempenho (`jogo.js`)

A mesa e as peças são desenhadas uma vez só. Durante o jogo muda apenas o `transform` das peças, resolvido pela GPU, para rodar liso em aparelhos lentos.

## Testes

```bash
node --test hoquei-de-mesa/test/*.test.js
```
