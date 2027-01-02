import { it } from 'vitest';
import { playSeeds } from './simulate.js';

it('partidas completas 1 a 30 terminam com contas corretas', () => playSeeds(1, 30), 60000);
