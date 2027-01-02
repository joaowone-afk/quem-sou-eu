import { it } from 'vitest';
import { playSeeds } from './simulate.js';

it('partidas completas 91 a 120 terminam com contas corretas', () => playSeeds(91, 120), 60000);
