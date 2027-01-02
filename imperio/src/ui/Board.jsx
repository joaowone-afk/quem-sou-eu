import { useEffect, useRef } from 'react';
import { BoardScene } from '../board/scene.js';
import { FlatBoard } from '../board/flat.js';

/** Hospeda o tabuleiro. `api` recebe a cena; `onReady` avisa quando pode animar. */
export function Board({ api, state, settings, demo = false, onTile, onReady }) {
  const host = useRef(null);
  const callbacks = useRef({});
  callbacks.current = { onTile, onReady };
  const { quality, speed, follow, view } = settings;

  useEffect(() => {
    let scene;
    let canvas;
    const options = { quality, onTile: (i) => callbacks.current.onTile?.(i) };
    try {
      canvas = document.createElement('canvas');
      host.current.append(canvas);
      scene = new BoardScene(canvas, options);
    } catch {
      canvas.remove();
      scene = new FlatBoard(host.current, options);
    }
    scene.demo = demo;
    api.current = scene;
    scene.sync(state);
    const measure = () => {
      const narrow = window.innerWidth < 1000;
      if (demo) scene.setInsets(narrow ? { left: 0, right: 0, top: 0, bottom: 330 } : { left: 420, right: 0, top: 0, bottom: 0 });
      else scene.setInsets(narrow ? { left: 4, right: 4, top: 124, bottom: 150 } : { left: 276, right: 306, top: 14, bottom: 92 });
    };
    measure();
    window.addEventListener('resize', measure);
    let alive = true;
    scene.init().then(() => alive && callbacks.current.onReady?.());
    return () => { alive = false; window.removeEventListener('resize', measure); scene.dispose(); canvas.remove(); };
    // A cena só é recriada ao trocar a qualidade gráfica; o estado chega por sync().
  }, [quality]); // eslint-disable-line

  useEffect(() => { Object.assign(api.current, { speed, follow }); }, [speed, follow, quality, api]);
  useEffect(() => { if (!demo) api.current.setView(view); }, [view, quality, demo, api]);
  return <div className="board" ref={host} role="img" aria-label="Tabuleiro do jogo. A lista de propriedades também está no botão Propriedades." />;
}
