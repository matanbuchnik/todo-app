const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

// Loaded once at startup; changes live in memory only and are never written back.
const todos = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'data', 'todos.json'), 'utf8')
);

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

const findIndex = (idParam) => {
  const id = Number(idParam);
  return todos.findIndex((t) => t.id === id);
};

app.get('/api/todos', (req, res) => {
  res.json(todos);
});

app.get('/api/todos/:id', (req, res) => {
  const i = findIndex(req.params.id);
  if (i === -1) return res.status(404).json({ error: 'Todo not found' });
  res.json(todos[i]);
});

app.post('/api/todos', (req, res) => {
  const body = req.body || {};
  if (typeof body.title !== 'string' || body.title.trim() === '') {
    return res.status(400).json({ error: 'title is required' });
  }
  const todo = {
    id: todos.reduce((max, t) => Math.max(max, t.id), 0) + 1,
    title: body.title.trim(),
    done: false,
    priority: body.priority || 'medium',
    category: body.category || 'personal',
    dueDate: body.dueDate,
    createdAt: new Date().toISOString(),
  };
  todos.push(todo);
  res.status(201).json(todo);
});

app.patch('/api/todos/:id', (req, res) => {
  const i = findIndex(req.params.id);
  if (i === -1) return res.status(404).json({ error: 'Todo not found' });
  const body = req.body || {};
  for (const field of ['title', 'done', 'priority', 'category', 'dueDate']) {
    if (field in body) todos[i][field] = body[field];
  }
  res.json(todos[i]);
});

app.delete('/api/todos/:id', (req, res) => {
  const i = findIndex(req.params.id);
  if (i === -1) return res.status(404).json({ error: 'Todo not found' });
  todos.splice(i, 1);
  res.status(204).end();
});

// Unknown routes and errors (e.g. malformed JSON) also answer with JSON.
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  res.status(status).json({ error: status === 500 ? 'Internal server error' : err.message });
});

app.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});
