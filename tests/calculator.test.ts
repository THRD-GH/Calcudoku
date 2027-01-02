/** The calculator: what is typed, what it comes to, and when it says that a cage is made. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Calculator, OPERATORS } from '../src/game/calculator.ts';
import type { Operator } from '../src/game/calculator.ts';

const KEYS: Record<string, (sum: Calculator) => void> = {
  '+': (sum) => sum.sign('+'),
  '-': (sum) => sum.sign('−'),
  '*': (sum) => sum.sign('×'),
  '/': (sum) => sum.sign('÷'),
  '=': (sum) => sum.equals(),
  '<': (sum) => sum.back(),
  C: (sum) => sum.clear(),
};

/** Presses these keys. "<" takes back, "C" clears. */
function typed(keys: string, sum = new Calculator()): Calculator {
  for (const key of keys) (KEYS[key] ?? (() => sum.digit(Number(key))))(sum);
  return sum;
}
const shows = (keys: string): string => typed(keys).parts.join(' ');
const comes = (keys: string): number | null => typed(keys).value;

test('× and ÷ come before + and −, and the rest goes from left to right', () => {
  const sums: [string, number][] = [
    ['7', 7],
    ['6*5*4', 120],
    ['2+3*4', 14],
    ['2*3+4*5-6/2', 23],
    ['12/5', 2.4],
    ['3-10', -7],
    ['10-2-3', 5],
    ['8/2/2', 2],
    ['100/8*2', 25],
    ['55+66', 121],
    ['7*6*5*4*3*2', 5040],
  ];
  for (const [keys, result] of sums) assert.equal(comes(keys), result, keys);
});

test('it agrees with the computer on sums of every kind', () => {
  let seed = 7;
  const next = (below: number): number => (seed = (seed * 48271) % 2147483647) % below;
  for (let i = 0; i < 500; i++) {
    let keys = String(next(20) + 1);
    for (let more = next(5); more >= 0; more--) keys += `${'+-*/'[next(4)]}${next(20) + 1}`;
    const should = new Function(`return ${keys}`)() as number;
    assert.ok(Math.abs(comes(keys)! - should) < 1e-9, `${keys} = ${should}`);
  }
});

test('while a sum is typed it has the result so far', () => {
  assert.equal(comes(''), null);
  assert.equal(comes('6*'), 6);
  assert.equal(comes('6*5+'), 30);
  for (const keys of ['6/0', '0/0', '6/0*0', '99999999*99999999']) assert.equal(comes(keys), null, keys);
});

test('a number has no zeros in front and eight digits at the most, and a sum twenty numbers', () => {
  assert.equal(shows('007'), '7');
  assert.equal(shows('0+00'), '0 + 0');
  assert.equal(shows('1234567890'), '12345678');
  // What does not fit any more is not added to the last number either.
  assert.equal(shows('1+'.repeat(30)), `${'1 + '.repeat(19)}1 +`);
  assert.equal(comes('1+'.repeat(30)), 20);
});

test('a sign waits for the first number, and the next sign takes the place of the last', () => {
  assert.equal(shows('+*5'), '5');
  assert.equal(shows('5+-*6'), '5 × 6');
});

test('it is taken back one key at a time, and cleared at once', () => {
  assert.equal(shows('12*34<'), '12 × 3');
  assert.equal(shows('12*34<<'), '12 ×');
  assert.equal(shows('12*34<<<'), '12');
  assert.equal(shows('12*34<<<<<<'), '');
  assert.equal(shows('12*34C'), '');
});

test('after = a digit begins a new sum, and a sign goes on from the result', () => {
  assert.equal(shows('6*5='), '6 × 5');
  assert.equal(shows('6*5=7'), '7');
  assert.equal(shows('6*5=*4'), '30 × 4');
  assert.equal(comes('6*5=*4='), 120);
  assert.equal(shows('6*5+='), '6 × 5');
  assert.equal(shows('='), '');
  // "=" itself can be taken back, and a result goes as a whole.
  assert.equal(shows('6*5=<'), '6 × 5');
  assert.equal(shows('6*5=<<'), '6 ×');
  assert.equal(shows('1/3=*<<'), '');
  assert.equal(shows('3-10=*<<'), '');
  assert.equal(shows('6/0=+1'), '1');
});

test('put away and opened again it still has the sum, but not a number by itself', () => {
  const again = (keys: string, then: string): string => {
    const sum = typed(keys);
    sum.putAway();
    return typed(then, sum).parts.join(' ');
  };
  assert.equal(again('6*5', ''), '6 × 5');
  assert.equal(again('6*5', '2'), '2');
  assert.equal(again('6*5', '*4'), '30 × 4');
  assert.equal(again('6*', ''), '');
  assert.equal(again('12', ''), '');
  assert.equal(again('', '3'), '3');
});

test('a cage is made with its own sign and no other, and only by a whole sum', () => {
  const makes = (keys: string, sign: Operator, target: number): boolean => typed(keys).makes({ sign, target });
  assert.deepEqual([...OPERATORS], ['+', '−', '×', '÷']);
  for (const [keys, sign, target] of [['6*5*4', '×', 120], ['4+5', '+', 9], ['7-2', '−', 5], ['6/3', '÷', 2], ['6*5*4=', '×', 120]] as const) {
    assert.ok(makes(keys, sign, target), keys);
  }
  assert.ok(!makes('6*5*4', '×', 60));
  assert.ok(!makes('6*5*4*', '×', 120), 'a sign at the end waits for its number');
  assert.ok(!makes('120', '×', 120), 'a number is no sum');
  assert.ok(!makes('60+60', '×', 120));
  assert.ok(!makes('2*3+114', '×', 120));
  assert.ok(!makes('2-7', '−', 5), 'the larger number comes first');
  assert.ok(!makes('', '+', 9));
});
