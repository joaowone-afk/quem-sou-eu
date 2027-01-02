import { it } from 'vitest';
import { playSeeds } from './simulate.js';

it('partidas completas 61 a 90 terminam com contas corretas', () => playSeeds(61, 90), 60000);
