// Pure filtering, sorting and paging: the functions never change the original list.

export function filterTodos(todos, { status, category, query }) {
  const text = query.trim().toLocaleLowerCase();
  return todos.filter((todo) =>
    (status === 'all' || todo.done === (status === 'done')) &&
    (category === 'all' || todo.category === category) &&
    String(todo.title).toLocaleLowerCase().includes(text));
}

const PRIORITY_RANK = { low: 1, medium: 2, high: 3 };

const SORT_KEYS = {
  dueDate: (todo) => todo.dueDate || null,
  priority: (todo) => PRIORITY_RANK[todo.priority] ?? null,
  createdAt: (todo) => todo.createdAt || null,
};

// Todos without a value for the chosen field stay at the end in both directions.
export function sortTodos(todos, { sortBy, ascending }) {
  const key = SORT_KEYS[sortBy];
  const direction = ascending ? 1 : -1;
  return [...todos].sort((a, b) => {
    const x = key(a);
    const y = key(b);
    if (x === y) return 0;
    if (x === null) return 1;
    if (y === null) return -1;
    return x < y ? -direction : direction;
  });
}

// Pages start at 1. A page number out of range gives the nearest page; an empty list has one empty page.
export function paginate(todos, page, pageSize) {
  const pageCount = Math.max(1, Math.ceil(todos.length / pageSize));
  const current = Math.min(Math.max(1, page), pageCount);
  return { items: todos.slice((current - 1) * pageSize, current * pageSize), pageCount };
}
