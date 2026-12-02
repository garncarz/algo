import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('./tree_game.html', import.meta.url), 'utf8');
const model = html.match(/\/\/ <model>\n([\s\S]*?)\/\/ <\/model>/)[1];
const { TREES, depth, nodes, traversal, nextVisitIndex, previousVisitIndex, javaProgram } = await import(`data:text/javascript;base64,${Buffer.from(model + '\nexport { TREES, depth, nodes, traversal, nextVisitIndex, previousVisitIndex, javaProgram };').toString('base64')}`);

test('all traversals visit the expected nodes for every example', () => {
  const expected = {
    balanced: [[1, 2, 4, 5, 3, 6, 7], [4, 2, 5, 1, 6, 3, 7], [4, 5, 2, 6, 7, 3, 1], [1, 2, 3, 4, 5, 6, 7]],
    skewed: [[1, 2, 3, 4], [4, 3, 2, 1], [4, 3, 2, 1], [1, 2, 3, 4]],
    missing: [[1, 2, 4, 3, 5], [2, 4, 1, 5, 3], [4, 2, 5, 3, 1], [1, 2, 3, 4, 5]],
    single: [[1], [1], [1], [1]],
    empty: [[], [], [], []]
  };
  for (const [name, orders] of Object.entries(expected)) {
    for (const [i, algorithm] of ['preorder', 'inorder', 'postorder', 'bfs'].entries()) {
      const events = traversal(TREES[name], algorithm);
      assert.deepEqual(events.at(-1).visited, orders[i], `${name} ${algorithm}`);
      assert.deepEqual(events.at(-1).stack, []);
      assert.deepEqual(events.at(-1).queue, []);
      assert.equal(events.at(-1).current, null);
      assert.equal(events[0].visited.length, 0);
    }
  }
});

test('DFS records null calls, waiting frames and visits independently', () => {
  const events = traversal(TREES.single, 'inorder');
  assert.ok(events.some(e => e.stack.length === 2 && e.stack[0] === 1 && e.stack[1] === null && e.visited.length === 0));
  assert.ok(events.some(e => e.message.includes('after its left subtree') && e.stack.join() === '1' && e.visited.length === 0));
  assert.ok(events.some(e => e.message.startsWith('Visit 1') && e.stack.join() === '1' && e.visited.join() === '1'));
  assert.ok(events.some(e => e.message.includes('after its right subtree') && e.visited.join() === '1'));
});

test('BFS snapshots expose FIFO removal and left-to-right appends', () => {
  const events = traversal(TREES.missing, 'bfs');
  assert.deepEqual(events.find(e => e.message === 'Remove 1 from the front of the queue.').queue, []);
  assert.deepEqual(events.find(e => e.message === 'Add left child 2 to the back.').queue, [2]);
  assert.deepEqual(events.find(e => e.message === 'Add right child 3 to the back.').queue, [2, 3]);
  assert.deepEqual(events.find(e => e.message === 'Remove 2 from the front of the queue.').queue, [3]);
  assert.deepEqual(events.find(e => e.message === 'Add right child 4 to the back.').queue, [3, 4]);
});

test('empty, single and skewed examples have node-count depths', () => {
  assert.equal(depth(TREES.empty), 0);
  assert.equal(depth(TREES.single), 1);
  assert.equal(depth(TREES.skewed), 4);
  assert.equal(nodes(TREES.missing).length, 5);
});

test('visit navigation advances one output at a time and can return from completion', () => {
  for (const root of [TREES.balanced, TREES.empty]) {
    for (const algorithm of ['preorder', 'inorder', 'postorder', 'bfs']) {
      const events = traversal(root, algorithm);
      let index = 0;
      for (let count = 1; count <= nodes(root).length; count++) {
        const prior = index;
        index = nextVisitIndex(events, index);
        assert.equal(events[index].visited.length, count);
        assert.equal(previousVisitIndex(events, index), prior);
      }
      const lastVisit = index;
      index = nextVisitIndex(events, index);
      assert.equal(index, events.length - 1);
      assert.equal(previousVisitIndex(events, index), lastVisit);
    }
  }
});

test('Java example builds the selected tree and maps every operation to a code line', () => {
  for (const root of Object.values(TREES)) {
    for (const algorithm of ['preorder', 'inorder', 'postorder', 'bfs']) {
      const lines = javaProgram(root, algorithm);
      const text = lines.map(line => line.text).join('\n');
      assert.match(text, new RegExp(`TreeNode root = ${root ? `n${root.val}` : 'null'};`));
      for (const n of nodes(root)) {
        assert.ok(text.includes(`TreeNode n${n.val} = new TreeNode(${n.val});`));
        for (const side of ['left', 'right']) {
          if (n[side]) assert.ok(text.includes(`n${n.val}.${side} = n${n[side].val};`));
        }
      }
      for (const event of traversal(root, algorithm)) {
        assert.equal(lines.filter(line => line.operation === (event.line === null ? 'start' : event.line)).length, 1);
      }
    }
  }
});

test('homepage links to the playground and the official exercises', () => {
  const homepage = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  assert.match(homepage, /href="tree_game\.html"/);
  for (const slug of ['maximum-depth-of-binary-tree', 'same-tree', 'binary-tree-preorder-traversal', 'binary-tree-inorder-traversal', 'binary-tree-postorder-traversal', 'binary-tree-level-order-traversal', 'invert-binary-tree', 'search-in-a-binary-search-tree']) {
    assert.ok(homepage.includes(`href="https://leetcode.com/problems/${slug}/"`), slug);
  }
});
