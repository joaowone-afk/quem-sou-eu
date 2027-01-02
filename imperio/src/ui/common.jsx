import { useEffect, useRef, useState } from 'react';
import { BOARD, GROUPS, kindOf, levelName, buildCost } from '../engine/board.js';
import { money, RULES } from '../engine/rules.js';
import { mortgageValue, unmortgageCost, rentOf } from '../engine/finance.js';
import { play } from '../audio/sound.js';
import { Icon } from './Icon.jsx';

export function Button({ kind = 'secondary', icon, children, onClick, className = '', ...rest }) {
  return (
    <button type="button" className={`btn ${kind} ${className}`} onClick={(e) => { play('click'); onClick?.(e); }} {...rest}>
      {icon && <Icon name={icon} />}{children}
    </button>
  );
}

/** Diálogo nativo: foco preso e Esc funcionam sem código extra. */
export function Modal({ title, onClose, children, footer, className = '', tone }) {
  const ref = useRef(null);
  const closer = useRef(onClose);
  closer.current = onClose;
  useEffect(() => {
    const d = ref.current;
    d.showModal();
    const cancel = (e) => { e.preventDefault(); closer.current?.(); };
    const reopen = () => { if (d.isConnected && !d.open) { if (closer.current) closer.current(); else d.showModal(); } };
    d.addEventListener('cancel', cancel);
    d.addEventListener('close', reopen);
    return () => { d.removeEventListener('close', reopen); d.removeEventListener('cancel', cancel); d.close(); };
  }, []);
  return (
    <dialog ref={ref} className={`modal ${className}`} aria-label={typeof title === 'string' ? title : undefined}>
      <header style={tone ? { background: tone, color: '#fff' } : undefined}>
        <h2>{title}</h2>
        {onClose && <button type="button" className="close" aria-label="Fechar" onClick={onClose}><Icon name="X" size={22} /></button>}
      </header>
      <div className="modal-body">{children}</div>
      {footer && <footer>{footer}</footer>}
    </dialog>
  );
}

/** Número que corre até o novo valor. */
export function Money({ value }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now(); const a = from.current; let id;
    if (a === value) return undefined;
    const step = (now) => {
      const t = Math.min(1, (now - start) / 600);
      from.current = Math.round(a + (value - a) * (1 - (1 - t) ** 3));
      setShown(from.current);
      if (t < 1) id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [value]);
  return <span className="num">{money(shown)}</span>;
}

/** Escritura da propriedade com tabela de aluguéis. */
export function Deed({ state, index }) {
  const space = BOARD[index];
  const group = GROUPS[space.group];
  const prop = state.props[index];
  const kind = kindOf(index);
  const owner = prop.owner === null ? null : state.players[prop.owner];
  const rows = kind === 'cor'
    ? space.rents.map((r, level) => [levelName(index, level), money(r), prop.level === level])
    : RULES[kind === 'transporte' ? 'transportRent' : 'companyFactor'].map((v, k) => [
      kind === 'transporte' ? `${k + 1} ${k ? 'aeroportos/portos' : 'aeroporto ou porto'}` : `${k + 1} ${k ? 'empresas' : 'empresa'}`,
      kind === 'transporte' ? money(v) : `${money(v)} × dados`, false]);
  return (
    <div className="deed">
      <div className="deed-head" style={{ background: group.color }}>
        <Icon name={group.icon} size={30} />
        <div><strong>{space.name}</strong><span>{group.name}</span></div>
      </div>
      <table>
        <tbody>
          {rows.map(([label, value, on]) => <tr key={label} className={on && owner ? 'on' : ''}><td>{label}</td><td className="num">{value}</td></tr>)}
        </tbody>
      </table>
      <dl>
        <div><dt>Preço</dt><dd>{money(space.price)}</dd></div>
        <div><dt>{kind === 'cor' ? 'Cada obra' : 'Ampliação'}</dt><dd>{money(buildCost(index))}</dd></div>
        <div><dt>Hipoteca</dt><dd>{money(mortgageValue(index))}</dd></div>
        <div><dt>Quitação</dt><dd>{money(unmortgageCost(index))}</dd></div>
      </dl>
      <p className="deed-note">
        {kind === 'cor' ? 'Com a categoria completa e sem obras, o aluguel dobra.' : 'A ampliação dobra o aluguel e exige ter as duas propriedades da categoria.'}
        {prop.boost > 0 && ` Valorizada: aluguel +${prop.boost * 100}%.`}
      </p>
      {owner && (
        <p className="deed-owner"><i style={{ background: owner.color }} />
          {prop.mortgaged ? `De ${owner.name}, hipotecada (não cobra aluguel)` : `De ${owner.name}. Aluguel agora: ${money(rentOf(state, index))}${kind === 'empresa' ? ' (com dados somando 7)' : ''}`}
        </p>
      )}
    </div>
  );
}
