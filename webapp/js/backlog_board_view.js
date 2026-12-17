/**
 * Tesseract Color-Coded Categorized Backlog Board View
 * Renders BacklogEngine items directly on the Home cockpit as a visual Kanban board
 * grouped by category, supporting both:
 *  - Priority Mode (sorted High -> Moderate -> Low, allowing shared high priorities)
 *  - Sequential Mode (1 -> 2 -> 3 steps, highlighting "Up Next" and locking downstream steps)
 */

const BACKLOG_CAT_MODES_KEY = 'tesseract_backlog_cat_modes';

const DRAFTED_BACKLOGS_PRESET = [
  // Household — Top-Down Sequential Cleaning (1 -> 18)
  { objective: 'Ceiling & cupboard outside clean', group: 'household', severity: 'high', seqOrder: 1 },
  { objective: 'Fan & wall clean', group: 'household', severity: 'high', seqOrder: 2 },
  { objective: 'Curtains wash', group: 'household', severity: 'moderate', seqOrder: 3, notes: 'Take down dusty curtains before wiping lower surfaces' },
  { objective: 'Berro up (top) clean', group: 'household', severity: 'moderate', seqOrder: 4 },
  { objective: 'Shelf 2x above clean', group: 'household', severity: 'moderate', seqOrder: 5 },
  { objective: 'Aircooler above clean', group: 'household', severity: 'moderate', seqOrder: 6 },
  { objective: 'Berro (inside) clean', group: 'household', severity: 'moderate', seqOrder: 7 },
  { objective: 'Dress shelf rearrange', group: 'household', severity: 'low', seqOrder: 8 },
  { objective: 'Clean green drawer', group: 'household', severity: 'low', seqOrder: 9 },
  { objective: 'PC & music desk clean', group: 'household', severity: 'moderate', seqOrder: 10 },
  { objective: 'Organise desk with file clip', group: 'household', severity: 'low', seqOrder: 11 },
  { objective: 'Bed below clean', group: 'household', severity: 'moderate', seqOrder: 12 },
  { objective: 'Sleeping mat & pillows sun', group: 'household', severity: 'low', seqOrder: 13 },
  { objective: 'Dustbin lid clean', group: 'household', severity: 'low', seqOrder: 14 },
  { objective: 'Bathroom clean', group: 'household', severity: 'high', seqOrder: 15 },
  { objective: 'Cockroach treatment — downstairs & upstairs', group: 'household', severity: 'high', seqOrder: 16 },
  { objective: 'Water bottle clean', group: 'household', severity: 'low', seqOrder: 17 },
  { objective: 'Cycle clean', group: 'household', severity: 'low', seqOrder: 18 },

  // Finance & Banking
  { objective: '15k money deposit', group: 'finance', severity: 'high' },
  { objective: 'Bank account creation', group: 'finance', severity: 'high' },
  { objective: 'Bank locker — take mom kammal', group: 'finance', severity: 'high' },
  { objective: 'Bank locker — put more things', group: 'finance', severity: 'high' },
  { objective: 'Bank apps login', group: 'finance', severity: 'moderate' },
  { objective: 'Bank website login', group: 'finance', severity: 'moderate' },
  { objective: 'HDFC Excel complete', group: 'finance', severity: 'moderate' },
  { objective: 'Money manager', group: 'finance', severity: 'moderate' },
  { objective: 'Groww details of IPO and purchase log', group: 'finance', severity: 'moderate' },

  // Work, Career & Learning
  { objective: 'PCAP complete', group: 'work', severity: 'high' },
  { objective: 'Machine learning project complete', group: 'work', severity: 'high' },
  { objective: 'Haz waste detection complete', group: 'work', severity: 'high' },
  { objective: 'ProIT bridge course do', group: 'work', severity: 'high' },
  { objective: 'Write & Improve — write', group: 'work', severity: 'moderate' },
  { objective: 'Write & Improve — test taking personal account', group: 'work', severity: 'moderate' },
  { objective: 'Professional advice — note it down', group: 'work', severity: 'moderate' },
  { objective: 'Project-related good things — note it down', group: 'work', severity: 'moderate' },
  { objective: 'Web cam usage', group: 'work', severity: 'low' },
  { objective: 'Books read', group: 'work', severity: 'low' },

  // Tesseract
  { objective: 'Tesseract app complete', group: 'tesseract', severity: 'high' },
  { objective: 'Continue daily gratitude & log it in Tesseract too', group: 'tesseract', severity: 'moderate' },

  // Tech & Phone
  { objective: 'WhatsApp backup in phone', group: 'tech', severity: 'high', notes: 'Do before resetting phone' },
  { objective: 'If possible reset phone', group: 'tech', severity: 'moderate', notes: 'After WhatsApp backup' },
  { objective: 'Clean phone in native', group: 'tech', severity: 'moderate' },
  { objective: 'Clean laptop', group: 'tech', severity: 'moderate' },
  { objective: 'Songs change to Spotify saved songs', group: 'tech', severity: 'low' },
  { objective: 'Phone ringtone change', group: 'tech', severity: 'low' },

  // Petty Errands & Personal
  { objective: 'Order stickable paper for shelves', group: 'petty', severity: 'moderate' },
  { objective: 'Order sofa cover', group: 'petty', severity: 'moderate' },
  { objective: 'Handkerchief new', group: 'petty', severity: 'moderate' },
  { objective: 'Powder box fix', group: 'petty', severity: 'low' },
  { objective: 'Write letter after a month', group: 'petty', severity: 'low', notes: 'Schedule ~1 month out' }
];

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

  reorderDrop(targetId) {
    const draggedId = this.draggedId;
    this.draggedId = null;
    if (!draggedId || draggedId === targetId) return;
    if (typeof BacklogEngine === 'undefined' || !Array.isArray(BacklogEngine.items)) return;

    const dragged = BacklogEngine.items.find(i => i.id === draggedId);
    const target = BacklogEngine.items.find(i => i.id === targetId);
    if (!dragged || !target) return;

    const targetGroup = target.group || 'work';
    dragged.group = targetGroup;

    const ordered = this.getOrderedItemsForGroup(BacklogEngine.items, targetGroup, 'sequential')
      .filter(i => i.id !== draggedId);
    const targetIdx = ordered.findIndex(i => i.id === targetId);
    if (targetIdx >= 0) {
      ordered.splice(targetIdx, 0, dragged);
    } else {
      ordered.push(dragged);
    }
    ordered.forEach((it, idx) => { it.seqOrder = idx + 1; });

    if (typeof BacklogEngine.save === 'function') BacklogEngine.save();
    this.render();
  },

  importDraftedBacklogs() {
    if (typeof BacklogEngine === 'undefined' || !Array.isArray(BacklogEngine.items)) return 0;
    const existingNames = new Set(
      BacklogEngine.items.map(i => (i.objective || '').trim().toLowerCase())
    );

    let addedCount = 0;
    const nowIso = new Date().toISOString();
    DRAFTED_BACKLOGS_PRESET.forEach((preset, idx) => {
      const key = preset.objective.trim().toLowerCase();
      if (existingNames.has(key)) return;
      existingNames.add(key);
      BacklogEngine.items.push({
        id: `bkl_draft_${Date.now()}_${idx}`,
        objective: preset.objective,
        group: preset.group,
        severity: preset.severity || 'moderate',
        recurrence: 'none',
        dueDate: '',
        reminderDate: null,
        notes: preset.notes || '',
        seqOrder: preset.seqOrder || (idx + 1),
        completed: false,
        completedAt: null,
        createdAt: nowIso
      });
      addedCount++;
    });

    // Enable Sequential mode for Household automatically
    const modes = this.getCategoryModes();
    modes.household = 'sequential';
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(BACKLOG_CAT_MODES_KEY, JSON.stringify(modes));
      }
    } catch (e) {
      console.warn('[BacklogBoard] Failed to save household sequential mode:', e);
    }

    if (typeof BacklogEngine.save === 'function') BacklogEngine.save();
    if (typeof showToast === 'function') {
      showToast(
        addedCount > 0
          ? `📥 Loaded ${addedCount} categorized tasks! Household set to Sequential (1 → 18).`
          : 'All drafted tasks are already on your board.',
        addedCount > 0 ? 'success' : 'info'
      );
    }
    this.render();
    return addedCount;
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

  reorderDrop(targetId) {
    const draggedId = this.draggedId;
    this.draggedId = null;
    if (!draggedId || draggedId === targetId) return;
    if (typeof BacklogEngine === 'undefined' || !Array.isArray(BacklogEngine.items)) return;

    const dragged = BacklogEngine.items.find(i => i.id === draggedId);
    const target = BacklogEngine.items.find(i => i.id === targetId);
    if (!dragged || !target) return;

    const targetGroup = target.group || 'work';
    dragged.group = targetGroup;

    const ordered = this.getOrderedItemsForGroup(BacklogEngine.items, targetGroup, 'sequential')
      .filter(i => i.id !== draggedId);
    const targetIdx = ordered.findIndex(i => i.id === targetId);
    if (targetIdx >= 0) {
      ordered.splice(targetIdx, 0, dragged);
    } else {
      ordered.push(dragged);
    }
    ordered.forEach((it, idx) => { it.seqOrder = idx + 1; });

    if (typeof BacklogEngine.save === 'function') BacklogEngine.save();
    this.render();
  },

  importDraftedBacklogs() {
    if (typeof BacklogEngine === 'undefined' || !Array.isArray(BacklogEngine.items)) return 0;
    const existingNames = new Set(
      BacklogEngine.items.map(i => (i.objective || '').trim().toLowerCase())
    );

    let addedCount = 0;
    const nowIso = new Date().toISOString();
    DRAFTED_BACKLOGS_PRESET.forEach((preset, idx) => {
      const key = preset.objective.trim().toLowerCase();
      if (existingNames.has(key)) return;
      existingNames.add(key);
      BacklogEngine.items.push({
        id: `bkl_draft_${Date.now()}_${idx}`,
        objective: preset.objective,
        group: preset.group,
        severity: preset.severity || 'moderate',
        recurrence: 'none',
        dueDate: '',
        reminderDate: null,
        notes: preset.notes || '',
        seqOrder: preset.seqOrder || (idx + 1),
        completed: false,
        completedAt: null,
        createdAt: nowIso
      });
      addedCount++;
    });

    // Enable Sequential mode for Household automatically
    const modes = this.getCategoryModes();
    modes.household = 'sequential';
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(BACKLOG_CAT_MODES_KEY, JSON.stringify(modes));
      }
    } catch (e) {
      console.warn('[BacklogBoard] Failed to save household sequential mode:', e);
    }

    if (typeof BacklogEngine.save === 'function') BacklogEngine.save();
    if (typeof showToast === 'function') {
      showToast(
        addedCount > 0
          ? `📥 Loaded ${addedCount} categorized tasks! Household set to Sequential (1 → 18).`
          : 'All drafted tasks are already on your board.',
        addedCount > 0 ? 'success' : 'info'
      );
    }
    this.render();
    return addedCount;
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

  reorderDrop(targetId) {
    const draggedId = this.draggedId;
    this.draggedId = null;
    if (!draggedId || draggedId === targetId) return;
    if (typeof BacklogEngine === 'undefined' || !Array.isArray(BacklogEngine.items)) return;

    const dragged = BacklogEngine.items.find(i => i.id === draggedId);
    const target = BacklogEngine.items.find(i => i.id === targetId);
    if (!dragged || !target) return;

    const targetGroup = target.group || 'work';
    dragged.group = targetGroup;

    const ordered = this.getOrderedItemsForGroup(BacklogEngine.items, targetGroup, 'sequential')
      .filter(i => i.id !== draggedId);
    const targetIdx = ordered.findIndex(i => i.id === targetId);
    if (targetIdx >= 0) {
      ordered.splice(targetIdx, 0, dragged);
    } else {
      ordered.push(dragged);
    }
    ordered.forEach((it, idx) => { it.seqOrder = idx + 1; });

    if (typeof BacklogEngine.save === 'function') BacklogEngine.save();
    this.render();
  },

  importDraftedBacklogs() {
    if (typeof BacklogEngine === 'undefined' || !Array.isArray(BacklogEngine.items)) return 0;
    const existingNames = new Set(
      BacklogEngine.items.map(i => (i.objective || '').trim().toLowerCase())
    );

    let addedCount = 0;
    const nowIso = new Date().toISOString();
    DRAFTED_BACKLOGS_PRESET.forEach((preset, idx) => {
      const key = preset.objective.trim().toLowerCase();
      if (existingNames.has(key)) return;
      existingNames.add(key);
      BacklogEngine.items.push({
        id: `bkl_draft_${Date.now()}_${idx}`,
        objective: preset.objective,
        group: preset.group,
        severity: preset.severity || 'moderate',
        recurrence: 'none',
        dueDate: '',
        reminderDate: null,
        notes: preset.notes || '',
        seqOrder: preset.seqOrder || (idx + 1),
        completed: false,
        completedAt: null,
        createdAt: nowIso
      });
      addedCount++;
    });

    // Enable Sequential mode for Household automatically
    const modes = this.getCategoryModes();
    modes.household = 'sequential';
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(BACKLOG_CAT_MODES_KEY, JSON.stringify(modes));
      }
    } catch (e) {
      console.warn('[BacklogBoard] Failed to save household sequential mode:', e);
    }

    if (typeof BacklogEngine.save === 'function') BacklogEngine.save();
    if (typeof showToast === 'function') {
      showToast(
        addedCount > 0
          ? `📥 Loaded ${addedCount} categorized tasks! Household set to Sequential (1 → 18).`
          : 'All drafted tasks are already on your board.',
        addedCount > 0 ? 'success' : 'info'
      );
    }
    this.render();
    return addedCount;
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
      { key: 'finance', label: 'Finance & Banking', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.12)' },
      { key: 'household', label: 'Household', color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.12)' },
      { key: 'tech', label: 'Tech & Phone', color: '#6366f1', bg: 'rgba(99, 102, 241, 0.12)' },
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
               ondragstart="BacklogBoardView.draggedId='${item.id}'"
               ondragover="event.preventDefault()"
               ondrop="event.stopPropagation(); BacklogBoardView.reorderDrop('${item.id}');">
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

    const existingNames = new Set(allItems.map(i => (i.objective || '').trim().toLowerCase()));
    const missingDraftCount = DRAFTED_BACKLOGS_PRESET.filter(p => !existingNames.has(p.objective.trim().toLowerCase())).length;

    container.innerHTML = `
      <div class="bkl-board-header-bar">
        <div>
          <h3 class="bkl-board-heading">🗂️ Categorized Backlog Board <span class="bkl-total-pill">${totalOpen} open</span></h3>
          <p class="bkl-board-sub">Switch any category between <b>🔴 Priority</b> (shared high priorities) and <b>🔢 Sequential</b> (1 → 2 → 3). Drag cards to reorder or move categories, and tick off items to clear them.</p>
        </div>
        <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
          ${missingDraftCount > 0 ? `
            <button type="button" class="btn btn-primary btn-xs" onclick="BacklogBoardView.importDraftedBacklogs()">
              📥 Load Drafted List (${missingDraftCount})
            </button>
          ` : ''}
          <a href="backlogs.html" class="btn btn-ghost btn-xs">Open Full Table ↗</a>
        </div>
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
