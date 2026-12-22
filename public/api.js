// The only file that talks to the server.
const BASE = '/api/todos';

async function request(url, method = 'GET', body) {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    const error = new Error(`${method} ${url} failed with status ${res.status}`);
    error.status = res.status;
    throw error;
  }
  return res.status === 204 ? null : res.json();
}

export async function getTodos() {
  return request(BASE);
}

export async function addTodo(todo) {
  return request(BASE, 'POST', todo);
}

export async function updateTodo(id, changes) {
  return request(`${BASE}/${id}`, 'PATCH', changes);
}

export async function deleteTodo(id) {
  return request(`${BASE}/${id}`, 'DELETE');
}
