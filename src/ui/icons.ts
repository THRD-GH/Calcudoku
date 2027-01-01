import { el } from '../kit/dom.ts';
import { icon, line, solid } from '../kit/icons.ts';

/** A button on a bar. Its drawing says what it does, and its name is there for who asks. */
export function iconButton(name: string, drawing: SVGSVGElement, act: () => void): HTMLButtonElement {
  const button = el('button', { class: 'icon-button', type: 'button', 'aria-label': name, title: name }, drawing);
  button.addEventListener('click', act);
  return button;
}

/** The next puzzle: the sign for the next track. */
export const nextIcon = (): SVGSVGElement => icon(undefined, solid('M3.4 3.4 10 8l-6.6 4.6z'), solid('M11 3.4h1.9v9.2H11z'));

/** From the beginning: an arrow that goes once round. */
export const restartIcon = (): SVGSVGElement =>
  icon(undefined, line('M14.05 3.6v3.3h-3.3'), line('M12.67 9.65a4.95 4.95 0 1 1-1.17-5.15l2.55 2.4'));
