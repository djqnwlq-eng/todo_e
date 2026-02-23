let currentTab = 'today';
let todoData = { today: [], upcoming: [] };

// Load saved data
chrome.storage.local.get('todoData', (result) => {
  if (result.todoData) {
    todoData = result.todoData;
  }
  render();
});

// Pin to side panel
const pinBtn = document.getElementById('pinBtn');
if (pinBtn) {
  pinBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'openSidePanel' });
    window.close();
  });
}

// Tab switching
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    currentTab = tab.dataset.tab;

    // Update header title
    const h1 = document.querySelector('.header h1');
    if (h1) {
      h1.textContent = currentTab === 'today' ? '오늘 할일' : '앞으로 할일';
    }

    render();
  });
});

// Add todo
document.getElementById('addBtn').addEventListener('click', addTodo);
document.getElementById('todoInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') addTodo();
});

// Clear completed
document.getElementById('clearBtn').addEventListener('click', () => {
  todoData[currentTab] = todoData[currentTab].filter(t => !t.done);
  save();
  render();
});

function addTodo() {
  const input = document.getElementById('todoInput');
  const text = input.value.trim();
  if (!text) return;

  todoData[currentTab].push({
    id: Date.now().toString(),
    text: text,
    done: false
  });

  input.value = '';
  save();
  render();
  input.focus();
}

function toggleTodo(id) {
  const item = todoData[currentTab].find(t => t.id === id);
  if (item) {
    item.done = !item.done;
    save();
    render();
  }
}

function deleteTodo(id) {
  const el = document.querySelector('[data-item-id="' + id + '"]');
  if (el) {
    el.classList.add('deleting');
    el.addEventListener('animationend', () => {
      todoData[currentTab] = todoData[currentTab].filter(t => t.id !== id);
      save();
      render();
    });
  } else {
    todoData[currentTab] = todoData[currentTab].filter(t => t.id !== id);
    save();
    render();
  }
}

function moveToToday(id) {
  const el = document.querySelector('[data-item-id="' + id + '"]');
  const item = todoData.upcoming.find(t => t.id === id);
  if (!item) return;

  if (el) {
    el.classList.add('moving');
    el.addEventListener('animationend', () => {
      todoData.upcoming = todoData.upcoming.filter(t => t.id !== id);
      item.done = false;
      todoData.today.push(item);
      save();
      render();
    });
  } else {
    todoData.upcoming = todoData.upcoming.filter(t => t.id !== id);
    item.done = false;
    todoData.today.push(item);
    save();
    render();
  }
}

function save() {
  chrome.storage.local.set({ todoData });
}

function render() {
  const list = document.getElementById('todoList');
  const emptyState = document.getElementById('emptyState');
  const items = todoData[currentTab] || [];

  // Update remain count
  const remain = items.filter(t => !t.done).length;
  const countEl = document.getElementById('remainCount');
  if (countEl) countEl.textContent = remain;

  if (items.length === 0) {
    list.style.display = 'none';
    emptyState.style.display = 'flex';
    return;
  }

  list.style.display = 'block';
  emptyState.style.display = 'none';

  list.innerHTML = items.map(item => {
    const doneClass = item.done ? 'completed' : '';
    const checked = item.done ? 'checked' : '';
    return (
      '<div class="todo-item ' + doneClass + '" data-item-id="' + item.id + '">' +
        '<input type="checkbox" ' + checked + ' data-id="' + item.id + '" />' +
        '<span class="todo-text">' + escapeHtml(item.text) + '</span>' +
        (currentTab === 'upcoming'
          ? '<button class="move-btn" data-id="' + item.id + '" title="오늘 할일로 이동">&#10132;</button>'
          : '') +
        '<button class="delete-btn" data-id="' + item.id + '" title="삭제">&#10005;</button>' +
      '</div>'
    );
  }).join('');

  // Bind checkbox events
  list.querySelectorAll('input[type="checkbox"]').forEach(cb => {
    cb.addEventListener('change', () => toggleTodo(cb.dataset.id));
  });

  // Bind move events
  list.querySelectorAll('.move-btn').forEach(btn => {
    btn.addEventListener('click', () => moveToToday(btn.dataset.id));
  });

  // Bind delete events
  list.querySelectorAll('.delete-btn').forEach(btn => {
    btn.addEventListener('click', () => deleteTodo(btn.dataset.id));
  });
}

// Sync across popup and side panel
chrome.storage.onChanged.addListener((changes) => {
  if (changes.todoData) {
    todoData = changes.todoData.newValue;
    render();
  }
});

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}
