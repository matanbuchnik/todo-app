import { getTodos, addTodo, updateTodo, deleteTodo } from './api.js';

const PRIORITIES = { low: 'נמוכה', medium: 'בינונית', high: 'גבוהה' };
const CATEGORIES = { personal: 'אישי', work: 'עבודה', home: 'בית', study: 'לימודים' };

const form = document.querySelector('#add-form');
const list = document.querySelector('#list');
const statusBox = document.querySelector('#status');
const errorBox = document.querySelector('#error');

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

function updateEmptyState() {
  statusBox.textContent = 'אין משימות.';
  statusBox.hidden = list.children.length > 0;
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
    card.replaceWith(next);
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
      card.remove();
      updateEmptyState();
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
    const card = createCard(await addTodo(data));
    list.append(card);
    updateEmptyState();
    form.reset();
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
    const todos = await getTodos();
    list.append(...todos.map(createCard));
    updateEmptyState();
    button.disabled = false;
  } catch (error) {
    statusBox.hidden = true;
    showError('טעינת המשימות', error);
  }
}

load();
