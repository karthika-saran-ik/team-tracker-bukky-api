const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      assignee TEXT NOT NULL,
      priority TEXT DEFAULT 'Medium',
      status TEXT DEFAULT 'To Do',
      due_date TEXT DEFAULT '',
      source TEXT DEFAULT '',
      updated_by TEXT DEFAULT '',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
}

initDB().then(() => console.log('Database initialized'));

app.get('/api/tasks', async (req, res) => {
  const result = await pool.query('SELECT * FROM tasks ORDER BY created_at DESC');
  const tasks = result.rows.map(row => ({
    id: row.id,
    name: row.name,
    desc: row.description,
    assignee: row.assignee,
    priority: row.priority,
    status: row.status,
    due: row.due_date,
    source: row.source,
    updatedBy: row.updated_by
  }));
  res.json(tasks);
});

app.post('/api/tasks', async (req, res) => {
  const { id, name, desc, assignee, priority, status, due, source, updatedBy } = req.body;
  const result = await pool.query(
    `INSERT INTO tasks (id, name, description, assignee, priority, status, due_date, source, updated_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING *`,
    [id, name, desc || '', assignee, priority || 'Medium', status || 'To Do', due || '', source || '', updatedBy || '']
  );
  res.json(result.rows[0]);
});

app.put('/api/tasks/:id', async (req, res) => {
  const { name, desc, assignee, priority, status, due, updatedBy } = req.body;
  const result = await pool.query(
    `UPDATE tasks SET name=$1, description=$2, assignee=$3, priority=$4, status=$5, due_date=$6, updated_by=$7, updated_at=NOW()
     WHERE id=$8 RETURNING *`,
    [name, desc || '', assignee, priority, status, due || '', updatedBy || '', req.params.id]
  );
  if (result.rows.length === 0) return res.status(404).json({ error: 'Not found' });
  res.json(result.rows[0]);
});

app.delete('/api/tasks/:id', async (req, res) => {
  const result = await pool.query('DELETE FROM tasks WHERE id=$1 RETURNING *', [req.params.id]);
  if (result.rows.length === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ deleted: true });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
