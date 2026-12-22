import { getTodos, addTodo, updateTodo, deleteTodo } from './api.js';
import { filterTodos, sortTodos, paginate } from './view.js';

const PRIORITIES = { low: 'נמוכה', medium: 'בינונית', high: 'גבוהה' };
const CATEGORIES = { personal: 'אישי', work: 'עבודה', home: 'בית', study: 'לימודים' };

const form = document.querySelector('#add-form');
const list = document.querySelector('#list');
const statusBox = document.querySelector('#status');
const errorBox = document.querySelector('#error');
const toolbar = document.querySelector('#toolbar');
const search = document.querySelector('#search');
const statusFilter = document.querySelector('#filter-status');
const categoryFilter = document.querySelector('#filter-category');
const sortSelect = document.querySelector('#sort-by');
const directionButton = document.querySelector('#direction');
const countBox = document.querySelector('#count');

let todos = [];
const cards = new Map(); // todo id -> its card, so filtering keeps the same elements
let ascending = true;
const PAGE_SIZE = 10;
let page = 1;
let matching = []; // the filtered and sorted todos, across all pages
const pager = document.querySelector('#pager');
const prevButton = document.querySelector('#prev');
const nextButton = document.querySelector('#next');
const pageNumbers = document.querySelector('#pages');
const pageInfo = document.querySelector('#page-info');

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function showError(action, error) {
  // Without a status there was no HTTP answer: network failure or timeout.
  const reason = error.status
    ? `השרת החזיר שגיאה (${error.status}).`
    : 'השרת לא עונה. בדקו שהוא פועל ונסו שוב.';
  errorBox.textContent = `${action} נכשלה. ${reason}`;
  errorBox.hidden = false;
}

// Offers every category found in the data and keeps the current choice if it still exists.
function updateCategoryOptions() {
  const chosen = categoryFilter.value;
  const found = [...new Set(todos.map((t) => t.category).filter(Boolean))];
  categoryFilter.replaceChildren(
    new Option('הכול', 'all'),
    ...found.map((c) => new Option(CATEGORIES[c] ?? c, c)),
  );
  categoryFilter.value = found.includes(chosen) ? chosen : 'all';
}

function render() {
  updateCategoryOptions();
  const filtered = filterTodos(todos, {
    status: statusFilter.value,
    category: categoryFilter.value,
    query: search.value,
  });
  matching = sortTodos(filtered, { sortBy: sortSelect.value, ascending });
  const { items, pageCount } = paginate(matching, page, PAGE_SIZE);
  page = Math.min(page, pageCount); // the current page may have become empty
  const nodes = items.map((t) => cards.get(t.id));

  // Touch only what changed, so a title being edited does not lose focus.
  const wanted = new Set(nodes);
  for (const node of [...list.children]) if (!wanted.has(node)) node.remove();
  nodes.forEach((node, i) => {
    if (list.children[i] !== node) list.insertBefore(node, list.children[i] ?? null);
  });

  directionButton.textContent = ascending ? '↑ סדר עולה' : '↓ סדר יורד';
  countBox.textContent = `${matching.length} מתוך ${todos.length}`;
  statusBox.textContent = todos.length ? 'אין משימות שמתאימות לסינון.' : 'אין משימות.';
  statusBox.hidden = matching.length > 0;
  renderPager(pageCount);
}

function renderPager(pageCount) {
  pager.hidden = matching.length === 0;
  prevButton.disabled = page === 1;
  nextButton.disabled = page === pageCount;
  pageInfo.textContent = `עמוד ${page} מתוך ${pageCount}`;
  pageNumbers.replaceChildren(...Array.from({ length: pageCount }, (_, i) => {
    const number = i + 1;
    const button = el('button', { type: 'button', className: 'secondary' }, String(number));
    if (number === page) button.setAttribute('aria-current', 'page');
    button.addEventListener('click', () => {
      goToPage(number);
      pageNumbers.children[number - 1].focus({ preventScroll: true });
    });
    return button;
  }));
}

function goToPage(number) {
  page = number;
  render();
  list.scrollIntoView({ block: 'start' });
}

// A new filter, search or sort starts again from the first page.
function showFirstPage() {
  page = 1;
  render();
}

// dueDate is "YYYY-MM-DD"; reformat the text to avoid time zone shifts.
const formatDate = (date) => String(date).split('-').reverse().join('.');

// Sends a change and redraws the card from the server's answer.
async function save(todo, card, changes, focusSelector) {
  errorBox.hidden = true;
  try {
    const updated = await updateTodo(todo.id, changes);
    const next = createCard(updated);
    const hadFocus = card.contains(document.activeElement);
    todos = todos.map((t) => (t.id === updated.id ? updated : t));
    cards.set(updated.id, next);
    render();
    if (hadFocus) next.querySelector(focusSelector).focus();
    return true;
  } catch (error) {
    showError('שמירת השינוי', error);
    return false;
  }
}

function editTitle(todo, card, titleButton) {
  const input = el('input', { type: 'text', className: 'title-input', value: todo.title });
  input.setAttribute('aria-label', 'עריכת כותרת');
  let finished = false;

  const cancel = () => {
    finished = true;
    input.replaceWith(titleButton);
  };

  const commit = async () => {
    if (finished) return;
    const title = input.value.trim();
    if (title === '' || title === todo.title) return cancel();
    finished = true;
    input.readOnly = true;
    // On failure keep the typed text, so Enter or leaving the field retries.
    if (!(await save(todo, card, { title }, '.title'))) {
      finished = false;
      input.readOnly = false;
    }
  };

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') commit();
    if (event.key === 'Escape' && !finished) {
      cancel();
      titleButton.focus();
    }
  });
  input.addEventListener('blur', commit);

  titleButton.replaceWith(input);
  input.focus();
}

function createCard(todo) {
  const card = el('li', { className: todo.done ? 'card done' : 'card' });

  const checkbox = el('input', { type: 'checkbox', className: 'check', checked: todo.done });
  checkbox.setAttribute('aria-label', `בוצע: ${todo.title}`);
  checkbox.addEventListener('change', async () => {
    checkbox.disabled = true;
    if (!(await save(todo, card, { done: checkbox.checked }, '.check'))) {
      checkbox.checked = todo.done;
      checkbox.disabled = false;
    }
  });

  const title = el('button', { type: 'button', className: 'title', title: 'לחצו לעריכה' }, todo.title);
  title.addEventListener('click', () => editTitle(todo, card, title));

  const meta = el('div', { className: 'meta' },
    el('span', { className: 'category' }, CATEGORIES[todo.category] ?? todo.category ?? ''),
    el('span', { className: `badge ${todo.priority}` }, `עדיפות ${PRIORITIES[todo.priority] ?? todo.priority}`),
    el('span', {}, todo.dueDate ? `יעד: ${formatDate(todo.dueDate)}` : 'ללא תאריך יעד'),
  );

  const remove = el('button', { type: 'button', className: 'delete' }, 'מחיקה');
  remove.addEventListener('click', async () => {
    if (!confirm(`למחוק את המשימה "${todo.title}"?`)) return;
    errorBox.hidden = true;
    remove.disabled = true;
    try {
      await deleteTodo(todo.id);
      todos = todos.filter((t) => t.id !== todo.id);
      cards.delete(todo.id);
      render();
    } catch (error) {
      remove.disabled = false;
      showError('מחיקת המשימה', error);
    }
  });

  card.append(checkbox, el('div', { className: 'body' }, title, meta), remove);
  return card;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  data.title = data.title.trim();
  if (!data.title) return form.elements.title.focus();
  if (!data.dueDate) delete data.dueDate;

  const button = form.querySelector('button');
  button.disabled = true;
  errorBox.hidden = true;
  try {
    const added = await addTodo(data);
    const card = createCard(added);
    todos = [...todos, added];
    cards.set(added.id, card);
    render();
    form.reset();
    if (card.isConnected) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    else {
      const index = matching.findIndex((t) => t.id === added.id);
      countBox.textContent += index === -1
        ? ' · המשימה נוספה, אבל הסינון מסתיר אותה'
        : ` · המשימה נוספה בעמוד ${Math.floor(index / PAGE_SIZE) + 1}`;
    }
  } catch (error) {
    showError('הוספת המשימה', error);
    errorBox.scrollIntoView({ block: 'center' });
  } finally {
    button.disabled = false;
  }
});

async function load() {
  // Adding is blocked until the list is in, so a new card is not shown twice.
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    todos = await getTodos();
    for (const todo of todos) cards.set(todo.id, createCard(todo));
    render();
    toolbar.hidden = false;
    button.disabled = false;
  } catch (error) {
    statusBox.hidden = true;
    showError('טעינת המשימות', error);
  }
}

search.addEventListener('input', showFirstPage);
statusFilter.addEventListener('change', showFirstPage);
categoryFilter.addEventListener('change', showFirstPage);
sortSelect.addEventListener('change', () => {
  // Dates start with the earliest, priority starts with high.
  ascending = sortSelect.value !== 'priority';
  showFirstPage();
});
directionButton.addEventListener('click', () => {
  ascending = !ascending;
  showFirstPage();
});
prevButton.addEventListener('click', () => goToPage(page - 1));
nextButton.addEventListener('click', () => goToPage(page + 1));

load();
