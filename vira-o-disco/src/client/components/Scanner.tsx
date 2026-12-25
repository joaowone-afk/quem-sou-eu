import jsQR from 'jsqr';
import { useEffect, useRef, useState } from 'react';
import { Button } from './ui';

type Detector = { detect(src: HTMLVideoElement): Promise<{ rawValue: string }[]> };

/** Pede a câmera só quando é montado e a desliga ao sair ou esconder a página. */
export function Scanner({ onRead, hint }: { onRead: (text: string) => void; hint: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const cb = useRef(onRead);
  cb.current = onRead;
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    let gen = 0;
    let last = { text: '', at: 0 };
    let detector: Detector | null = null;
    const canvas = document.createElement('canvas');
    const g = canvas.getContext('2d', { willReadFrequently: true })!;

    const stop = () => {
      gen++;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
    };

    const read = async (v: HTMLVideoElement): Promise<string | null> => {
      if (detector) {
        try { return (await detector.detect(v))[0]?.rawValue ?? null; } catch { detector = null; }
      }
      const k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
      canvas.width = Math.round(v.videoWidth * k); canvas.height = Math.round(v.videoHeight * k);
      g.drawImage(v, 0, 0, canvas.width, canvas.height);
      const img = g.getImageData(0, 0, canvas.width, canvas.height);
      return jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' })?.data ?? null;
    };

    const start = async () => {
      stop();
      const mine = gen;
      setError(null);
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Este navegador não dá acesso à câmera. Abra o jogo no Safari ou no Chrome, por HTTPS.');
        return;
      }
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        });
        if (mine !== gen) { s.getTracks().forEach((t) => t.stop()); return; }
        stream = s;
      } catch (e) {
        if (mine !== gen) return;
        const name = (e as DOMException).name;
        setError(name === 'NotAllowedError'
          ? 'A câmera está bloqueada. Libere a permissão nos ajustes do navegador e tente de novo.'
          : name === 'NotFoundError' ? 'Nenhuma câmera encontrada neste aparelho.' : 'Não foi possível abrir a câmera.');
        return;
      }
      const v = video.current!;
      v.srcObject = stream;
      await v.play().catch(() => {});
      try {
        const BD = (window as unknown as { BarcodeDetector?: { new (o: object): Detector; getSupportedFormats(): Promise<string[]> } }).BarcodeDetector;
        if (BD && (await BD.getSupportedFormats()).includes('qr_code')) detector = new BD({ formats: ['qr_code'] });
      } catch { detector = null; }
      const loop = async () => {
        if (mine !== gen) return;
        if (v.readyState >= 2 && v.videoWidth) {
          const text = await read(v);
          if (mine !== gen) return;
          const t = Date.now();
          if (text && (text !== last.text || t - last.at > 2500)) { last = { text, at: t }; cb.current(text); }
        }
        timer = window.setTimeout(loop, 130);
      };
      void loop();
    };

    const vis = () => (document.hidden ? stop() : void start());
    if (!document.hidden) void start();
    document.addEventListener('visibilitychange', vis);
    return () => { document.removeEventListener('visibilitychange', vis); stop(); };
  }, [attempt]);

  return (
    <div className="space-y-3">
      <div className="relative mx-auto aspect-square w-full max-w-sm wide:max-w-[62vh] overflow-hidden rounded-3xl border-2 border-violet bg-black">
        <video ref={video} playsInline muted className="size-full object-cover" />
        {error
          ? <div className="absolute inset-0 grid place-content-center gap-4 bg-deck p-6 text-center"><p>{error}</p><Button small onClick={() => setAttempt((n) => n + 1)}>Tentar de novo</Button></div>
          : <div className="pointer-events-none absolute inset-[14%] rounded-3xl border-4 border-white/85 shadow-[0_0_0_100vmax_rgb(9_10_28/.45)]" />}
      </div>
      <p className="text-center text-haze">{hint}</p>
    </div>
  );
}
