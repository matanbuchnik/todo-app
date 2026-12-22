# Todo app

- Express only. Do not add other npm packages.
- Data lives in memory, loaded from `data/todos.json` at startup. Never write to that file; a restart restores the mock data.
- Every API answer is JSON with the right status code (204 for DELETE has no body).
- Run with `npm start` (port 3000).
- The front end is plain HTML, CSS and JavaScript in `public/`, served with `express.static`. No framework, no build step.
- The page reaches the server only through `public/api.js`.
