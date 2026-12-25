import { motion } from 'framer-motion';
import { useState } from 'react';
import { canRotate, rotate } from '../lib/useWide';
import { Button } from './ui';

export function RotateHint({ onSkip }: { onSkip: () => void }) {
  const [auto, setAuto] = useState(canRotate);
  return (
    <div role="dialog" aria-label="Gire o celular" className="fixed inset-0 z-30 flex flex-col items-center justify-center gap-7 bg-night p-8 text-center">
      <motion.div animate={{ rotate: [0, 0, -90, -90] }} transition={{ duration: 2.2, repeat: Infinity, times: [0, 0.25, 0.6, 1] }}
        className="grid h-44 w-24 place-items-center rounded-2xl border-[6px] border-white bg-deck" aria-hidden>
        <span className="flex rotate-90 gap-1">{['bg-volt', 'bg-violet', 'bg-magenta'].map((c) => <i key={c} className={`h-9 w-7 rounded ${c}`} />)}</span>
      </motion.div>
      <div>
        <h2 className="font-display text-2xl font-extrabold">Gire o celular</h2>
        <p className="mt-2 text-haze">Deitado, a linha do tempo aparece inteira. Se a tela não girar, desligue o bloqueio de rotação do aparelho.</p>
      </div>
      <div className="w-full max-w-sm space-y-3">
        {auto && <Button onClick={async () => { if (!(await rotate())) setAuto(false); }}>GIRAR A TELA</Button>}
        <Button tone="ghost" onClick={onSkip}>JOGAR COM O CELULAR EM PÉ</Button>
      </div>
    </div>
  );
}
