import { it } from 'vitest';
import { playSeeds } from './simulate.js';

it('partidas completas 31 a 60 terminam com contas corretas', () => playSeeds(31, 60), 60000);
