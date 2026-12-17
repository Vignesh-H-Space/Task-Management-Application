const { describe, it, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

const storage = {};
global.localStorage = {
  getItem: (key) => storage[key] || null,
  setItem: (key, val) => { storage[key] = String(val); },
  removeItem: (key) => { delete storage[key]; },
  clear: () => { Object.keys(storage).forEach(k => delete storage[k]); }
};

global.BacklogEngine = {
  items: [],
  save: () => {}
};

const { BacklogBoardView } = require('../../js/backlog_board_view.js');

describe('Backlog Board View (Categorized Priority & Sequential) Tests', () => {
  beforeEach(() => {
    global.localStorage.clear();
    global.BacklogEngine.items = [];
  });

  it('sorts Priority Mode items High -> Moderate -> Low while allowing shared high priority', () => {
    const items = [
      { id: '1', objective: 'Low task', group: 'work', severity: 'low', completed: false },
      { id: '2', objective: 'High B', group: 'work', severity: 'high', completed: false },
      { id: '3', objective: 'High A', group: 'work', severity: 'high', completed: false },
      { id: '4', objective: 'Done task', group: 'work', severity: 'high', completed: true }
    ];

    const ordered = BacklogBoardView.getOrderedItemsForGroup(items, 'work', 'priority');
    assert.strictEqual(ordered.length, 3, 'Should hide completed tasks from active board');
    assert.strictEqual(ordered[0].severity, 'high');
    assert.strictEqual(ordered[1].severity, 'high');
    assert.strictEqual(ordered[2].id, '1');
  });

  it('orders Sequential Mode items by seqOrder and advances next step when Step 1 is ticked off', () => {
    global.BacklogEngine.items = [
      { id: 's2', objective: 'Step 2', group: 'tesseract', severity: 'low', seqOrder: 2, completed: false },
      { id: 's1', objective: 'Step 1', group: 'tesseract', severity: 'moderate', seqOrder: 1, completed: false },
      { id: 's3', objective: 'Step 3', group: 'tesseract', severity: 'high', seqOrder: 3, completed: false }
    ];

    let ordered = BacklogBoardView.getOrderedItemsForGroup(global.BacklogEngine.items, 'tesseract', 'sequential');
    assert.deepStrictEqual(ordered.map(i => i.id), ['s1', 's2', 's3']);

    // Tick off Step 1
    BacklogBoardView.toggleComplete('s1');
    assert.strictEqual(global.BacklogEngine.items.find(i => i.id === 's1').completed, true);

    ordered = BacklogBoardView.getOrderedItemsForGroup(global.BacklogEngine.items, 'tesseract', 'sequential');
    assert.deepStrictEqual(ordered.map(i => i.id), ['s2', 's3']);
  });

  it('persists per-category Priority/Sequential mode toggles', () => {
    BacklogBoardView.setCategoryMode('work', 'sequential');
    const modes = BacklogBoardView.getCategoryModes();
    assert.strictEqual(modes.work, 'sequential');

    BacklogBoardView.toggleCategoryMode('work');
    assert.strictEqual(BacklogBoardView.getCategoryModes().work, 'priority');
  });
});
