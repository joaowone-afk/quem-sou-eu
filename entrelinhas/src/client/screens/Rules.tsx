import { IconButton } from '../components/ui';

export const RulesText = () => (
  <div className="prose">
    <p className="lede">Diga uma pista que alguns entendam, mas não todos. Quem chegar primeiro à casa 30 do livro vence.</p>
    <h3>Cada rodada</h3>
    <ol className="steps">
      <li><b>A pista.</b> O narrador olha suas 6 cartas, escolhe uma em segredo e escreve uma frase, palavra ou ideia inspirada nela.</li>
      <li><b>As cartas.</b> O aparelho passa de mão em mão. Cada um escolhe, entre as suas, a carta que melhor combina com a pista.</li>
      <li><b>A mesa.</b> Todas as cartas são embaralhadas e numeradas. Ninguém sabe de quem é cada uma.</li>
      <li><b>O voto.</b> Todos, menos o narrador, votam em segredo na carta que acham ser a original. Não vale votar na própria.</li>
      <li><b>A revelação.</b> Aparecem a carta original, os donos e os votos. Os pontos andam no tabuleiro.</li>
    </ol>
    <h3>Pontos</h3>
    <dl className="points">
      <div><dt>Só alguns acertam</dt><dd><b>3</b> para o narrador e <b>3</b> para cada um que acertou</dd></div>
      <div><dt>Todos acertam, ou ninguém</dt><dd><b>0</b> para o narrador e <b>2</b> para cada um dos outros</dd></div>
      <div><dt>Votaram na sua carta</dt><dd><b>+1</b> por voto, menos para o narrador</dd></div>
    </dl>
    <h3>Quando a IA narra</h3>
    <p>Ela olha as ilustrações da própria mão, escolhe uma em segredo e cria a pista. Todos os jogadores escolhem cartas e votam. A pontuação é a mesma, mas a IA não ganha pontos nem anda no tabuleiro.</p>
    <h3>Jogadores IA</h3>
    <p>Na tela de jogadores dá para pôr a IA na disputa. Ela recebe seis cartas, escolhe, vota, narra na vez dela e soma pontos como todo mundo. Só vê a pista e as cartas que uma pessoa no lugar dela veria.</p>
    <h3>Fim da partida</h3>
    <p>Quando alguém chega à casa 30, a rodada termina normalmente e vence quem tiver mais pontos. Se vocês escolheram um número de rodadas, a partida também acaba ao fim da última. Empate divide a vitória.</p>
    <h3>Para narrar bem</h3>
    <p>Não descreva a carta: conte o que ela faz você sentir ou lembrar. Uma pista óbvia dá pontos aos outros, e uma impossível também.</p>
  </div>
);
export const Rules = ({ onBack }: { onBack: () => void }) => (
  <main className="page"><header className="bar-top"><IconButton icon="back" label="Voltar" onClick={onBack} /><h1>Regras</h1></header><RulesText /></main>
);
