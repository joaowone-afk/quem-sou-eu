# Entrelinhas

Jogo de mesa digital de interpretação de imagens, para 3 a 8 pessoas no mesmo aparelho. Um narrador dá uma pista inspirada em uma carta ilustrada, os outros escolhem cartas que combinem com ela e todos tentam descobrir a original. Nome, regras escritas, interface e as 200 ilustrações são próprios do projeto.

Este jogo é independente dos outros do repositório: tem dependências, servidor e publicação próprios.

## Rodar

```bash
cd entrelinhas
npm install
npm run dev          # jogo e servidor em http://localhost:8788
```

Para jogar pelo celular na mesma rede, abra `http://IP-DO-COMPUTADOR:8788`. Com `npm run dev:client` a interface recarrega sozinha a cada mudança (deixe `npm run dev` aberto em outro terminal se for usar a IA).

## Configurar o Narrador IA

O Narrador IA olha as ilustrações de verdade: as seis imagens da mão dele vão para um modelo de visão da Anthropic, que escolhe uma em segredo e escreve a pista. Sem IA disponível, o jogo avisa que o recurso precisa ser configurado e oferece o narrador humano. Ele nunca inventa uma resposta.

**Dentro do claude.ai** (jogo aberto como artifact) não é preciso chave: a página pede a pista ao Claude pela conta de quem está jogando, com a permissão dessa pessoa (`src/client/lib/claude.ts`). O artifact precisa declarar a capacidade `sample` com `images: true`.

**Em um site próprio**, configure o servidor:

1. Crie uma chave em <https://platform.claude.com>. O uso é cobrado na sua conta.
2. No seu computador: copie `.dev.vars.example` para `.dev.vars` e preencha `ANTHROPIC_API_KEY`.
3. No site publicado: `npx wrangler secret put ANTHROPIC_API_KEY`
4. Recomendado em site público: `npx wrangler secret put AI_ACCESS_CODE`. Quem quiser usar a IA precisa digitar esse código em Configurações, e assim desconhecidos não gastam os seus créditos.

O modelo está em `ANTHROPIC_MODEL`, no `wrangler.toml`. O padrão exige retenção de dados de 30 dias na conta da Anthropic. Se um filtro de segurança recusar um pedido, a própria API tenta outro modelo (`fallbacks` em `src/worker/narrator.ts`). Cada endereço IP pode fazer até 60 pedidos à IA por minuto.

## Publicar (Cloudflare Workers)

```bash
npx wrangler login
npm run deploy
```

## Testes

```bash
npm run typecheck
npm test                                # regras, pontuação, partidas simuladas e servidor da IA
npm run build && npm run test:e2e       # partidas inteiras no navegador (precisa do Playwright)
```

- **Pontuação:** todas as quantidades possíveis de acertos, de 3 a 8 jogadores, com narrador humano e IA.
- **Simulação:** 600 partidas completas, de 3 a 8 jogadores nos quatro modos de narrador. Em cada etapa as 200 cartas são contadas, para garantir que nenhuma some ou se repete.
- **IA:** os testes usam um servidor que imita a API (`test/mock-api.mjs`). Eles conferem que as imagens reais são enviadas, mas não medem a qualidade das pistas.

## Como está organizado

| Pasta | O que tem |
| --- | --- |
| `src/engine` | Regras, pontuação, baralho e estatísticas, sem interface. `apply(partida, ação)` devolve a nova partida ou recusa a ação. |
| `src/client` | Telas e componentes em React. |
| `src/worker` | Servidor: entrega o jogo e faz a ponte com a IA. |
| `art` | Código que desenha as cartas, a capa, o tabuleiro e os avatares. `npm run art:cards -- 12 40-45` redesenha só algumas (precisa do Playwright e do Pillow). |
| `public` | Imagens prontas. |

**Para o modo online:** guarde a partida no servidor, aplique as ações com `apply` e envie a cada jogador só `viewFor(partida, jogador)` (`src/engine/view.ts`), que esconde mãos, donos, votos e a carta original até a votação terminar.

## Decisões de regra

- A partida acaba no fim da rodada em que alguém chega à casa 30, ou ao fim do número de rodadas escolhido. Vence quem tem mais pontos, e empate divide a vitória.
- As rodadas da IA não tiram a vez de narrar de ninguém. A IA tem mão própria de seis cartas e não aparece no placar.
- Jogadores IA contam como jogadores comuns: têm mão, narram, votam e pontuam. Agem depois das pessoas em cada etapa, e a partida precisa de ao menos uma pessoa.
- Se a IA falhar, dá para tentar de novo ou passar a rodada ao próximo jogador.
- No modo local a partida fica salva no navegador do aparelho. Ela é codificada, mas não criptografada: quem abrir as ferramentas de desenvolvedor consegue ver as cartas.
