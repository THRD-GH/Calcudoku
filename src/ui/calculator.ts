import type { Cage } from '../core/types.ts';
import { OPERATORS } from '../game/calculator.ts';
import type { Calculator } from '../game/calculator.ts';
import { el } from '../kit/dom.ts';
import { eraseIcon } from '../kit/icons.ts';
import { keepClear } from '../kit/keep-clear.ts';
import { openOverlay } from '../kit/panels.ts';
import { bindTap } from '../kit/taps.ts';
import { grouped } from './hint-text.ts';

interface Key {
  /** Its place, by this name in the stylesheet. */
  at: string;
  name: string;
  /** The colour, as on the keys of the page. */
  group: 'digit' | 'aid' | 'edit' | 'session';
  press: 'close' | ((sum: Calculator) => void);
  /** What it is on a keyboard. */
  typed: string[];
  drawing?: () => SVGSVGElement;
  /** What is on it, if that is not its name. */
  label?: string;
}

const SIGN_NAMES = ['plus', 'minus', 'times', 'divided by'];
const SIGNS_TYPED = [['+'], ['-', '−'], ['*', 'x', '×'], ['/', ':', '÷']];

const KEYS: Key[] = [
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(
    (digit): Key => ({ at: `d${digit}`, name: String(digit), group: 'digit', press: (sum) => sum.digit(digit), typed: [String(digit)] }),
  ),
  ...OPERATORS.map((sign, i): Key => ({ at: `s${i}`, name: SIGN_NAMES[i], label: sign, group: 'aid', press: (sum) => sum.sign(sign), typed: SIGNS_TYPED[i] })),
  { at: 'back', name: 'Take back', group: 'edit', press: (sum) => sum.back(), typed: ['Backspace'], drawing: eraseIcon },
  { at: 'clear', name: 'Clear', label: 'C', group: 'edit', press: (sum) => sum.clear(), typed: ['Delete', 'c'] },
  { at: 'equals', name: 'equals', label: '=', group: 'aid', press: (sum) => sum.equals(), typed: ['=', 'Enter'] },
  { at: 'close', name: 'Close', group: 'session', press: 'close', typed: ['s'] },
];

const shown = (n: number): string => grouped(n).replace('-', '−');

/**
 * A calculator over the keys, to check a sum that was worked out in the head. The board can be
 * seen all the time, and the number of the cage stands beside the result. What was typed is
 * still there when it is opened again.
 */
export function openCalculator(sum: Calculator, { sign, target }: Cage, page: { board: HTMLElement; buttons: HTMLElement; spots: HTMLElement[] }): void {
  const cage = el('b', { class: 'sets-cage', title: 'The number of this cage' });
  const typed = el('span', { class: 'calc-sum' });
  const result = el('span', { class: 'calc-result', 'aria-live': 'polite' });
  const keys = el(
    'div',
    { class: 'calc-keys' },
    ...KEYS.map(({ at, name, label = name, group, drawing }, i) =>
      el('button', { class: `key ${group} ${at}`, type: 'button', style: `grid-area:${at}`, 'data-key': i, 'aria-label': name }, drawing ? drawing() : label),
    ),
  );
  const show = (): void => {
    const { parts, value, done } = sum;
    const whole = [...parts.map((part, i) => (i % 2 === 0 ? shown(Number(part)) : part)), ...(done ? ['='] : [])];
    // One number by itself is in the line below already.
    typed.textContent = whole.length > 1 ? whole.join('\u00a0') : '';
    result.textContent = value !== null ? shown(value) : parts.length > 0 ? '–' : '0';
    result.classList.toggle('done', done);
    const met = sum.makes({ sign, target });
    cage.textContent = `${target}${sign}${met ? '\u00a0✓' : ''}`;
    cage.classList.toggle('met', met);
  };
  const press = (i: number): void => {
    const act = KEYS[i]?.press;
    if (act === 'close') return close();
    act?.(sum);
    show();
  };
  bindTap(keys, { onTap: press, doubleTap: false, quick: true }, (node) => Number(node.closest<HTMLElement>('[data-key]')?.dataset.key ?? -1));

  const panel = el('div', { class: 'panel calculator' }, el('h2', { text: 'Calculator' }), el('div', { class: 'calc-display' }, cage, typed, result), keys);
  panel.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const i = KEYS.findIndex(({ typed: names }) => names.includes(e.key.length === 1 ? e.key.toLowerCase() : e.key));
    if (i < 0) return;
    // Somebody who goes from key to key with Tab presses them with Enter.
    if (e.key === 'Enter' && e.target instanceof Element && e.target.matches('button:focus-visible')) return;
    e.preventDefault();
    // The page has an S as well, and would open it again.
    e.stopPropagation();
    press(i);
  });
  show();
  const close = openOverlay(() => panel, {
    overlayClass: 'hint-sheet calc-sheet',
    onClosed: () => {
      letGo();
      sum.putAway();
    },
  });
  const letGo = keepClear(panel.parentElement!, panel, { ...page, widest: 443 });
}
