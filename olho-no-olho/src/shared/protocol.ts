import type { Action, View } from './game';

export type ClientMsg = { t: 'hello'; token: string | null } | { t: 'action'; action: Action };

export type ServerMsg =
  | { t: 'joined'; token: string }
  | { t: 'state'; view: View | null; rivalOnline: boolean }
  | { t: 'error'; code: 'no_room' | 'full'; error: string };
