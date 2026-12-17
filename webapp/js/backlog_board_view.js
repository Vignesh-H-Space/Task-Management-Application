/**
 * Tesseract Color-Coded Categorized Backlog Board View
 * Renders BacklogEngine items directly on the Home cockpit as a visual Kanban board
 * grouped by category, supporting both:
 *  - Priority Mode (sorted High -> Moderate -> Low, allowing shared high priorities)
 *  - Sequential Mode (1 -> 2 -> 3 steps, highlighting "Up Next" and locking downstream steps)
 */

const BACKLOG_CAT_MODES_KEY = 'tesseract_backlog_cat_modes';

const BacklogBoardView = {
  draggedId: null,

  getCategoryModes() {
    try {
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(BACKLOG_CAT_MODES_KEY) : null;
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      console.warn('[BacklogBoard] Failed to read category modes:', e);
      return {};
    }
  },

  setCategoryMode(groupKey, mode) {
    const modes = this.getCategoryModes();
    modes[groupKey] = mode; // 'priority' | 'sequential'
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(BACKLOG_CAT_MODES_KEY, JSON.stringify(modes));
      }
    } catch (e) {
      console.warn('[BacklogBoard] Failed to save category modes:', e);
    }
    this.render();
  },

  toggleCategoryMode(groupKey) {
    const modes = this.getCategoryModes();
    const next = modes[groupKey] === 'sequential' ? 'priority' : 'sequential';
    this.setCategoryMode(groupKey, next);
  },

  getSeverityWeight(sev) {
    if (sev === 'high') return 3;
    if (sev === 'moderate') return 2;
    return 1;
  },

  getOrderedItemsForGroup(items, groupKey, mode) {
    const groupItems = (items || []).filter(i => !i.completed && (i.group || 'work') === groupKey);
    if (mode === 'sequential') {
      return groupItems.slice().sort((a, b) => {
        const ordA = typeof a.seqOrder === 'number' ? a.seqOrder : Number.MAX_SAFE_INTEGER;
        const ordB = typeof b.seqOrder === 'number' ? b.seqOrder : Number.MAX_SAFE_INTEGER;
        if (ordA !== ordB) return ordA - ordB;
        return new Date(a.createdAt || 0) - new Date(b.createdAt || 0);
      });
    }
    // Default: Priority Mode (High -> Moderate -> Low, then newest/due)
    return groupItems.slice().sort((a, b) => {
      const diff = this.getSeverityWeight(b.severity) - this.getSeverityWeight(a.severity);
      if (diff !== 0) return diff;
      if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return (a.objective || '').localeCompare(b.objective || '');
    });
  },

  toggleComplete(id) {
    if (typeof BacklogEngine === 'undefined' || !Array.isArray(BacklogEngine.items)) return;
    const item = BacklogEngine.items.find(i => i.id === id);
    if (!item) return;

    item.completed = true;
    item.completedAt = new Date().toISOString();

    if (typeof HorizonBridge !== 'undefined' && typeof HorizonBridge.syncBacklogToHorizonTask === 'function') {
      HorizonBridge.syncBacklogToHorizonTask(item);
    }
    if (typeof BacklogEngine.save === 'function') BacklogEngine.save();
    if (typeof XPEngine !== 'undefined' && typeof XPEngine.award === 'function') {
      XPEngine.award(25, `Backlog Cleared: ${item.objective}`);
    }
    if (typeof showToast === 'function') {
      showToast(`✅ Cleared "${item.objective}" (moved to Completed Backlogs)`, 'success');
    }
    this.render();
    if (typeof updateSidebarBadges === 'function') updateSidebarBadges();
  },

  cycleSeverity(id) {
    if (typeof BacklogEngine === 'undefined' || !Array.isArray(BacklogEngine.items)) return;
    const item = BacklogEngine.items.find(i => i.id === id);
    if (!item) return;

    const order = ['low', 'moderate', 'high'];
    const nextIdx = (order.indexOf(item.severity || 'low') + 1) % order.length;
    item.severity = order[nextIdx];

    if (typeof HorizonBridge !== 'undefined' && typeof HorizonBridge.syncBacklogToHorizonTask === 'function') {
      HorizonBridge.syncBacklogToHorizonTask(item);
    }
    if (typeof BacklogEngine.save === 'function') BacklogEngine.save();
    this.render();
  },

  moveStep(id, direction) {
    if (typeof BacklogEngine === 'undefined' || !Array.isArray(BacklogEngine.items)) return;
    const item = BacklogEngine.items.find(i => i.id === id);
    if (!item) return;

    const groupKey = item.group || 'work';
    const ordered = this.getOrderedItemsForGroup(BacklogEngine.items, groupKey, 'sequential');
    // Normalize seqOrder across the group
    ordered.forEach((it, idx) => { it.seqOrder = idx + 1; });

    const idx = ordered.findIndex(i => i.id === id);
    const swapIdx = idx + direction;
    if (idx < 0 || swapIdx < 0 || swapIdx >= ordered.length) return;

    const temp = ordered[idx].seqOrder;
    ordered[idx].seqOrder = ordered[swapIdx].seqOrder;
    ordered[swapIdx].seqOrder = temp;

    if (typeof BacklogEngine.save === 'function') BacklogEngine.save();
    this.render();
  },

  moveToGroup(id, targetGroup) {
    if (typeof BacklogEngine === 'undefined' || !Array.isArray(BacklogEngine.items)) return;
    const item = BacklogEngine.items.find(i => i.id === id);
    if (!item || item.group === targetGroup) return;

    item.group = targetGroup;
    const targetItems = BacklogEngine.items.filter(i => !i.completed && i.group === targetGroup && i.id !== id);
    item.seqOrder = targetItems.length + 1;

    if (typeof BacklogEngine.save === 'function') BacklogEngine.save();
    this.render();
  },

  quickAddToGroup(groupKey, inputEl) {
    const title = (inputEl.value || '').trim();
    if (!title) return;
    if (typeof BacklogEngine === 'undefined') return;

    const openInGroup = (BacklogEngine.items || []).filter(i => !i.completed && i.group === groupKey);
    const newItem = {
      id: `bkl_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      objective: title,
      group: groupKey,
      severity: 'moderate',
      recurrence: 'none',
      dueDate: '',
      reminderDate: null,
      notes: '',
      seqOrder: openInGroup.length + 1,
      completed: false,
      completedAt: null,
      createdAt: new Date().toISOString()
    };

    BacklogEngine.items.unshift(newItem);
    if (typeof BacklogEngine.save === 'function') BacklogEngine.save();
    inputEl.value = '';
    if (typeof showToast === 'function') {
      showToast(`📥 Added "${title}" to ${groupKey}`, 'success');
    }
    this.render();
  },

  pushToToday(id) {
    if (typeof BacklogEngine === 'undefined' || !Array.isArray(BacklogEngine.items)) return;
    const item = BacklogEngine.items.find(i => i.id === id);
    if (!item) return;

    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

    item.dueDate = todayStr;
    if (typeof BacklogEngine.save === 'function') BacklogEngine.save();

    if (typeof HorizonBridge !== 'undefined' && typeof HorizonBridge.syncBacklogToHorizonTask === 'function') {
      HorizonBridge.syncBacklogToHorizonTask(item);
    }
    if (typeof showToast === 'function') {
      showToast(`🎯 Pushed "${item.objective}" to Today's Target!`, 'success');
    }
    if (typeof renderAll === 'function') renderAll();
  },

  render() {
    if (typeof document === 'undefined') return;
    const container = document.getElementById('backlog-board-container');
    if (!container) return;

    const groups = (typeof BACKLOG_GROUPS !== 'undefined') ? Object.values(BACKLOG_GROUPS) : [
      { key: 'work', label: 'Work', color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.12)' },
      { key: 'household', label: 'Household', color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.12)' },
      { key: 'physical', label: 'Physical', color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)' },
      { key: 'tesseract', label: 'Tesseract', color: '#f43f5e', bg: 'rgba(244, 63, 94, 0.12)' },
      { key: 'petty', label: 'Petty Errands', color: '#06b6d4', bg: 'rgba(6, 182, 212, 0.12)' },
      { key: 'other', label: 'Other', color: '#64748b', bg: 'rgba(100, 116, 139, 0.12)' }
    ];

    const severities = (typeof BACKLOG_SEVERITIES !== 'undefined') ? BACKLOG_SEVERITIES : {
      high: { key: 'high', label: 'High', color: '#ef4444' },
      moderate: { key: 'moderate', label: 'Moderate', color: '#f59e0b' },
      low: { key: 'low', label: 'Low', color: '#10b981' }
    };

    const allItems = (typeof BacklogEngine !== 'undefined' && Array.isArray(BacklogEngine.items))
      ? BacklogEngine.items
      : [];
    const modes = this.getCategoryModes();
    const esc = typeof escapeHTML === 'function' ? escapeHTML : (s => String(s || ''));
    const totalOpen = allItems.filter(i => !i.completed).length;

    const searchQ = (typeof state !== 'undefined' && state.searchQuery) ? state.searchQuery.trim().toLowerCase() : '';
    const filteredItems = searchQ
      ? allItems.filter(i => (i.objective || '').toLowerCase().includes(searchQ) || (i.notes || '').toLowerCase().includes(searchQ))
      : allItems;

    let columnsHtml = groups.map(group => {
      const mode = modes[group.key] === 'sequential' ? 'sequential' : 'priority';
      const ordered = this.getOrderedItemsForGroup(filteredItems, group.key, mode);
      const isSeq = mode === 'sequential';

      const cardsHtml = ordered.length > 0 ? ordered.map((item, idx) => {
        const sev = severities[item.severity || 'low'] || severities.low;
        const isUpNext = isSeq && idx === 0;
        const isLockedStep = isSeq && idx > 0;

        return `
          <div class="bkl-board-card sev-${sev.key} ${isUpNext ? 'is-up-next' : ''} ${isLockedStep ? 'is-locked-step' : ''}"
               style="--sev-color: ${sev.color}; --group-color: ${group.color};"
               draggable="true"
               ondragstart="BacklogBoardView.draggedId='${item.id}'">
            <div class="bkl-card-top">
              <label class="bkl-check-wrap" title="Tick off (archives to Completed Backlogs)">
                <input type="checkbox" class="custom-checkbox" onchange="BacklogBoardView.toggleComplete('${item.id}')">
              </label>
              <div class="bkl-card-title-wrap">
                ${isSeq ? `<span class="bkl-step-badge ${isUpNext ? 'up-next' : 'locked'}">${isUpNext ? `▶ Step 1 • Up Next` : `🔒 Step ${idx + 1}`}</span>` : ''}
                <div class="bkl-card-title">${esc(item.objective)}</div>
                ${item.notes ? `<div class="bkl-card-notes">${esc(item.notes)}</div>` : ''}
              </div>
            </div>
            <div class="bkl-card-footer">
              <button type="button" class="bkl-sev-chip sev-${sev.key}" onclick="BacklogBoardView.cycleSeverity('${item.id}')" title="Click to change priority">
                <span class="bkl-sev-dot"></span> ${sev.label}
              </button>
              <div class="bkl-card-actions">
                ${isSeq ? `
                  <button type="button" class="bkl-mini-btn" onclick="BacklogBoardView.moveStep('${item.id}', -1)" ${idx === 0 ? 'disabled' : ''} title="Move step earlier">↑</button>
                  <button type="button" class="bkl-mini-btn" onclick="BacklogBoardView.moveStep('${item.id}', 1)" ${idx === ordered.length - 1 ? 'disabled' : ''} title="Move step later">↓</button>
                ` : ''}
                <button type="button" class="bkl-mini-btn bkl-today-btn" onclick="BacklogBoardView.pushToToday('${item.id}')" title="Send to Today's Target">🎯 Today</button>
              </div>
            </div>
          </div>
        `;
      }).join('') : `
        <div class="bkl-col-empty">No open items in ${esc(group.label)}</div>
      `;

      return `
        <div class="bkl-board-col"
             style="--group-color: ${group.color}; --group-bg: ${group.bg};"
             ondragover="event.preventDefault()"
             ondrop="if(BacklogBoardView.draggedId){ BacklogBoardView.moveToGroup(BacklogBoardView.draggedId, '${group.key}'); BacklogBoardView.draggedId=null; }">
          <div class="bkl-col-header">
            <div class="bkl-col-title-row">
              <span class="bkl-col-dot"></span>
              <h3 class="bkl-col-title">${esc(group.label)}</h3>
              <span class="bkl-col-count">${ordered.length}</span>
            </div>
            <button type="button"
                    class="bkl-mode-toggle ${isSeq ? 'is-seq' : 'is-prio'}"
                    onclick="BacklogBoardView.toggleCategoryMode('${group.key}')"
                    title="${isSeq ? 'Sequential Mode (Step 1 -> 2 -> 3). Click to switch to Priority Mode.' : 'Priority Mode (High -> Low). Click to switch to Sequential Mode.'}">
              ${isSeq ? '🔢 Sequential' : '🔴 Priority'}
            </button>
          </div>
          <div class="bkl-col-quick-add">
            <input type="text"
                   class="bkl-quick-input"
                   placeholder="+ Add to ${esc(group.label)}... (Enter ↵)"
                   onkeydown="if(event.key==='Enter') BacklogBoardView.quickAddToGroup('${group.key}', this)">
          </div>
          <div class="bkl-col-cards">
            ${cardsHtml}
          </div>
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <div class="bkl-board-header-bar">
        <div>
          <h3 class="bkl-board-heading">🗂️ Categorized Backlog Board <span class="bkl-total-pill">${totalOpen} open</span></h3>
          <p class="bkl-board-sub">Switch any category between <b>🔴 Priority</b> (shared high priorities) and <b>🔢 Sequential</b> (1 → 2 → 3). Tick off items to clear them from the board.</p>
        </div>
        <a href="backlogs.html" class="btn btn-ghost btn-xs">Open Full Table ↗</a>
      </div>
      <div class="bkl-board-grid">
        ${columnsHtml}
      </div>
    `;

    if (typeof lucide !== 'undefined') lucide.createIcons();
  }
};

function renderBacklogBoardView() {
  BacklogBoardView.render();
}

if (typeof window !== 'undefined') {
  window.BacklogBoardView = BacklogBoardView;
  window.renderBacklogBoardView = renderBacklogBoardView;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { BacklogBoardView, renderBacklogBoardView };
}
