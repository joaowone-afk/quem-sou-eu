# Hóquei de mesa

Jogo de air hockey de parque de diversões, para o navegador. Contra o computador (3 níveis) ou a dois na mesma tela. HTML, CSS e JavaScript puros, sem instalação nem build: abra `index.html`.

## Controles

| | Celular / tablet | Computador |
|---|---|---|
| Azul | dedo na metade azul | mouse ou WASD |
| Rosa (a dois) | dedo na metade rosa | setas |

Contra o computador, as setas também movem o azul. `P` ou `Esc` pausa.

## Física (`fisica.js`)

Unidades reais (mesa de 2 × 1 m, disco de 25 g), em passos fixos de 1 ms:

- **Colchão de ar:** atrito seco mínimo, viscosidade, arrasto do ar e um sopro levemente irregular dos furos.
- **Batidas:** impulso com massa dos dois corpos; batidas fortes dissipam mais energia.
- **Giro:** o atrito no contato faz o disco girar, e o giro muda o ângulo de saída na tabela.
- **Rebatedor:** tem massa e é puxado pela mão com força limitada, então sente o tranco.
- **Trave:** o disco bate na quina do gol e pode voltar.

`robo.js` é o adversário: só move a própria mão, com atraso de reação, velocidade e pontaria limitados por nível.

## Testes

```bash
node --test hoquei-de-mesa/test/*.test.js
```
