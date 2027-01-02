// Regras, tutorial, configurações e resultado final.
import { useEffect, useRef, useState } from 'react';
import { ranking } from '../../engine/finance.js';
import { money, COLORS } from '../../engine/rules.js';
import { Avatar } from '../Avatar.jsx';
import { Icon } from '../Icon.jsx';
import { Button, Modal } from '../common.jsx';

const RULE_SECTIONS = [
  ['Objetivo', 'Seja o último jogador sem falir ou tenha o maior patrimônio quando acabar o limite de rodadas. Patrimônio = dinheiro + propriedades + construções + renda fixa − empréstimos.'],
  ['Turno', 'Lance os dois dados e ande a soma. Dupla dá direito a jogar de novo; a terceira dupla seguida leva à prisão. Antes de lançar e antes de encerrar você pode construir, hipotecar, vender, negociar e usar o banco.'],
  ['Partida', 'A cada volta completa você recebe R$ 2.000.'],
  ['Comprar', 'Parou em uma propriedade livre? Compre pelo preço da escritura. Se recusar, ela vai a leilão (a opção pode ser desligada ao criar a partida).'],
  ['Aluguel', 'Quem para na propriedade de outro paga aluguel. Categoria completa sem obras cobra o dobro. Aeroportos e portos valem mais juntos: R$ 250, 500, 1.000 e 2.000. Empresas cobram R$ 40 × dados, ou R$ 100 × dados com as duas.'],
  ['Construir', 'Com a categoria completa e sem hipotecas: 1, 2 e 3 casas, depois prédio e, por fim, hotel. Construa por igual: a diferença entre as propriedades da categoria é de no máximo um nível. Aeroportos, portos e empresas aceitam uma ampliação, que dobra o aluguel.'],
  ['Hipotecar e vender', 'A hipoteca rende 50% do preço e suspende o aluguel; quitar custa 55%. O banco compra propriedades por 70% do preço e obras pela metade. Venda as obras da categoria antes.'],
  ['Empréstimo', 'O limite é metade do valor dos seus bens, entre R$ 2.000 e R$ 10.000. Juros de 10% a cada volta.'],
  ['Prisão', 'Você sai com uma dupla, pagando R$ 500 ou usando um habeas corpus. Na terceira tentativa sem dupla, paga a fiança e anda. Preso também recebe aluguel.'],
  ['Leilão', 'Os lances sobem de R$ 100 em R$ 100, um jogador por vez. Quem sai não volta. A casa Leilão sorteia uma propriedade livre.'],
  ['Investimento', 'Renda fixa volta com +25% na próxima Partida. Ações e startup se resolvem na hora com um dado.'],
  ['Negociar', 'No seu turno, troque propriedades, dinheiro e isenções de aluguel por algumas rodadas. O outro jogador pode aceitar, recusar ou fazer uma contraproposta. São até 4 propostas por turno.'],
  ['Falência', 'Sem dinheiro para uma cobrança, você pode vender, hipotecar ou pegar empréstimo. Se não der, declare falência: as obras são liquidadas e o resto vai para o credor.'],
];
export function RulesDialog({ onClose }) {
  return <Modal title="Regras" onClose={onClose} className="wide"><dl className="rules">{RULE_SECTIONS.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl></Modal>;
}

const STEPS = [
  ['Crown', 'Bem-vindo ao Império', 'Você começa com R$ 15.000. Compre, construa e negocie até ser o mais rico do tabuleiro.'],
  ['Dices', 'Lance os dados', 'No seu turno, toque em “Lançar dados”. A cada volta completa você ganha R$ 2.000.'],
  ['KeyRound', 'Compre propriedades', 'Parou em um lugar sem dono? Compre. Quando os outros pararem ali, pagam aluguel a você.'],
  ['Hammer', 'Complete e construa', 'Com todas as propriedades de uma cor, construa casas, prédios e hotéis em “Propriedades”. É aí que o aluguel dispara.'],
  ['Handshake', 'Negocie', 'Falta uma propriedade para completar a cor? Faça uma proposta ao dono com dinheiro, trocas ou isenção de aluguel.'],
  ['Landmark', 'Cuide do caixa', 'Guarde uma reserva para os aluguéis. No aperto, hipoteque ou pegue um empréstimo. Toque em qualquer casa do tabuleiro para ver os detalhes.'],
];
export function TutorialDialog({ onClose }) {
  const [step, setStep] = useState(0);
  const [icon, title, text] = STEPS[step];
  const last = step === STEPS.length - 1;
  return (
    <Modal title="Como jogar" onClose={onClose} footer={<>{step > 0 && <Button onClick={() => setStep(step - 1)}>Voltar</Button>}<Button kind="primary" onClick={() => (last ? onClose() : setStep(step + 1))}>{last ? 'Começar a jogar' : 'Próximo'}</Button></>}>
      <div className="tutorial" key={step}><span style={{ background: COLORS[step] }}><Icon name={icon} size={72} /></span><h3>{title}</h3><p>{text}</p></div>
      <p className="center"><small>Passo {step + 1} de {STEPS.length}</small></p>
    </Modal>
  );
}

const Choice = ({ label, value, options, onChange }) => (
  <div className="setting"><span>{label}</span><div className="segmented" role="group" aria-label={label}>{options.map(([v, text]) => <button type="button" key={String(v)} aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}</div></div>
);
export function SettingsDialog({ settings, onChange, onClose, inGame, onRestart, onQuit, onRules, onTutorial }) {
  const [confirm, setConfirm] = useState(false);
  const set = (key) => (value) => onChange({ ...settings, [key]: value });
  return (
    <Modal title="Configurações" onClose={onClose}>
      <label className="setting" htmlFor="volume"><span>Volume</span><input id="volume" type="range" min="0" max="1" step="0.05" value={settings.volume} onChange={(e) => set('volume')(Number(e.target.value))} /></label>
      <Choice label="Velocidade" value={settings.speed} onChange={set('speed')} options={[[1, 'Normal'], [1.8, 'Rápida'], [4, 'Turbo']]} />
      <Choice label="Câmera" value={settings.view} onChange={set('view')} options={[['3d', '3D'], ['topo', 'De cima']]} />
      <Choice label="Seguir o peão" value={settings.follow} onChange={set('follow')} options={[[true, 'Sim'], [false, 'Não']]} />
      <Choice label="Gráficos" value={settings.quality} onChange={set('quality')} options={[['alta', 'Altos'], ['baixa', 'Leves']]} />
      <div className="row"><Button icon="BookOpen" onClick={onRules}>Regras</Button><Button icon="GraduationCap" onClick={onTutorial}>Tutorial</Button></div>
      {inGame && (
        <div className="row danger-zone">
          <Button icon="Flag" onClick={onQuit}>Salvar e sair</Button>
          {confirm
            ? <Button kind="danger" icon="RotateCcw" onClick={onRestart}>Apagar e recomeçar</Button>
            : <Button icon="RotateCcw" onClick={() => setConfirm(true)}>Reiniciar partida</Button>}
        </div>
      )}
    </Modal>
  );
}

function Confetti() {
  const ref = useRef(null);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const c = ref.current; const x = c.getContext('2d');
    const w = (c.width = window.innerWidth); const h = (c.height = window.innerHeight);
    const bits = Array.from({ length: 170 }, () => ({ x: Math.random() * w, y: -Math.random() * h, v: 2 + Math.random() * 3.5, s: 6 + Math.random() * 8, a: Math.random() * 6, c: COLORS[Math.floor(Math.random() * 6)] }));
    let id; const start = performance.now();
    const draw = (now) => {
      x.clearRect(0, 0, w, h);
      for (const b of bits) {
        b.y += b.v; b.a += 0.06;
        if (b.y > h && now - start < 9000) b.y = -20;
        x.save(); x.translate(b.x + Math.sin(b.a) * 22, b.y); x.rotate(b.a); x.fillStyle = b.c; x.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2 * Math.abs(Math.cos(b.a)) + 1); x.restore();
      }
      if (now - start < 14000) id = requestAnimationFrame(draw);
    };
    id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, []);
  return <canvas className="confetti" ref={ref} aria-hidden="true" />;
}

export function ResultsDialog({ state, onClose, onRestart, onQuit }) {
  const table = ranking(state);
  const champion = state.players[state.result.champion];
  const richest = state.players.reduce((a, b) => (b.peak > a.peak ? b : a));
  return (
    <Modal title="Fim de jogo" className="wide results" onClose={onClose} footer={<><Button icon="Flag" onClick={onQuit}>Menu inicial</Button><Button kind="primary" icon="RotateCcw" onClick={onRestart}>Jogar de novo</Button></>}>
      <Confetti />
      <div className="champion" style={{ background: champion.color }}>
        <Icon name="Crown" size={54} /><Avatar character={champion.character} color="#fffaf0" size={118} />
        <h3>{champion.name}</h3><p>{state.result.reason === 'falencia' ? 'Último império de pé' : `Maior patrimônio após ${state.round} rodadas`}</p>
      </div>
      <div className="scroll">
        <table className="ranking">
          <thead><tr><th>Jogador</th><th>Patrimônio</th><th>Dinheiro</th><th>Propriedades</th><th>Maior fortuna</th></tr></thead>
          <tbody>
            {table.map((r, k) => {
              const p = state.players[r.id];
              return <tr key={r.id}><td><b>{k + 1}º</b> <Avatar character={p.character} color={p.color} size={30} /> {p.name}</td><td>{r.bankrupt ? 'Faliu' : money(r.total)}</td><td>{money(r.cash)}</td><td>{r.props}{r.bankrupt ? ' ao falir' : ''}</td><td>{money(r.peak)}</td></tr>;
            })}
          </tbody>
        </table>
      </div>
      <p className="center">Maior fortuna da partida: <b>{richest.name}</b>, com {money(richest.peak)}.</p>
    </Modal>
  );
}
