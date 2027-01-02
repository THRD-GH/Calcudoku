import { el } from '../kit/dom.ts';
import { dot, icon, line } from '../kit/icons.ts';

/** A button on a bar. Its drawing says what it does, and its name is there for who asks. */
export function iconButton(name: string, drawing: SVGSVGElement, act: () => void): HTMLButtonElement {
  const button = el('button', { class: 'icon-button', type: 'button', 'aria-label': name, title: name }, drawing);
  button.addEventListener('click', act);
  return button;
}

/** A table with a heading row, as in Kakuro: the sets that fit. */
export const tableIcon = (): SVGSVGElement =>
  icon(undefined, line('M3.2 2.8h9.6a1 1 0 0 1 1 1v8.4a1 1 0 0 1-1 1H3.2a1 1 0 0 1-1-1V3.8a1 1 0 0 1 1-1z'), line('M2.2 6.3h11.6M2.2 9.8h11.6M6.3 6.3v6.9'));

/** A pocket calculator: its display, and two rows of keys. */
export const calculatorIcon = (): SVGSVGElement =>
  icon(
    undefined,
    line('M4.1 1.8h7.8a1 1 0 0 1 1 1v10.4a1 1 0 0 1-1 1H4.1a1 1 0 0 1-1-1V2.8a1 1 0 0 1 1-1z'),
    line('M5.6 4.9h4.8'),
    ...[8.1, 11.3].flatMap((y) => [5.6, 8, 10.4].map((x) => dot(x, y, 0.85))),
  );
