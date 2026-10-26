import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('./stack_queue_game.html', import.meta.url), 'utf8');
const model = html.match(/\/\/ <model>\n([\s\S]*?)\/\/ <\/model>/)[1];
const { Structure, EXERCISES } = await import(`data:text/javascript;base64,${Buffer.from(model + '\nexport { Structure, EXERCISES };').toString('base64')}`);

test('identical insertions produce LIFO and FIFO removal orders', () => {
  for (const mode of ['stack', 'queue']) {
    const state = new Structure(mode);
    [10, 20, 30].forEach(value => state.run('add', value));
    assert.deepEqual(state.order(), mode === 'stack' ? [30, 20, 10] : [10, 20, 30]);
    assert.equal(state.run('peek').result, mode === 'stack' ? 30 : 10);
    assert.equal(state.values.length, 3);
    const removed = Array.from({ length: 3 }, () => state.run('remove').result);
    assert.deepEqual(removed, mode === 'stack' ? [30, 20, 10] : [10, 20, 30]);
  }
});

test('empty operations follow Java ArrayDeque contracts and are recorded', () => {
  for (const mode of ['stack', 'queue']) {
    const state = new Structure(mode);
    assert.equal(state.run('peek').result, 'null');
    assert.equal(state.run('remove').result, mode === 'stack' ? 'NoSuchElementException' : 'null');
    assert.equal(state.values.length, 0);
    assert.equal(state.history.length, 2);
    assert.match(state.history[1], mode === 'stack' ? /stack.pop\(\);.*throws NoSuchElementException/ : /queue.poll\(\);.*returns null/);
  }
});

test('rapid repeated operations preserve duplicates, zero, negatives, and history', () => {
  const state = new Structure('queue');
  for (let index = 0; index < 100; index++) [0, -3, -3].forEach(value => state.run('add', value));
  for (let index = 0; index < 100; index++) {
    assert.deepEqual([state.run('remove').result, state.run('remove').result, state.run('remove').result], [0, -3, -3]);
  }
  assert.equal(state.history.length, 600);
  assert.deepEqual(state.order(), []);
});

test('all predefined prediction answers agree with executed operations', () => {
  for (const exercise of EXERCISES) {
    const state = new Structure(exercise.mode);
    exercise.ops.forEach(([action, value]) => state.run(action, value));
    const actual = exercise.title.includes('remaining values') ? state.order().join(', ') : String(state.run(exercise.question.includes('.peek()') ? 'peek' : 'remove').result);
    assert.equal(actual, exercise.answer, exercise.title);
    assert.equal(exercise.choices.filter(choice => choice === actual).length, 1);
  }
});
