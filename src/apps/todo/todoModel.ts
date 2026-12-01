import { pool } from '../../../db';

export interface TodoItem {
  id: number;
  title: string;
  isCompleted: boolean;
  createdAt: string;
}

interface TodoRow {
  id: number;
  title: string;
  is_completed: boolean;
  created_at: Date | string;
}

function mapTodoRow(row: TodoRow): TodoItem {
  return {
    id: row.id,
    title: row.title,
    isCompleted: row.is_completed,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : String(row.created_at),
  };
}

export async function listTodos(): Promise<TodoItem[]> {
  const result = await pool.query<TodoRow>(
    'SELECT id, title, is_completed, created_at FROM todo_tasks ORDER BY id ASC'
  );
  return result.rows.map(mapTodoRow);
}

export async function createTodo(title: string): Promise<TodoItem> {
  const result = await pool.query<TodoRow>(
    `INSERT INTO todo_tasks (title)
     VALUES ($1)
     RETURNING id, title, is_completed, created_at`,
    [title]
  );
  return mapTodoRow(result.rows[0]);
}

export async function updateTodoCompleted(
  id: number,
  isCompleted: boolean
): Promise<TodoItem | null> {
  const result = await pool.query<TodoRow>(
    `UPDATE todo_tasks
     SET is_completed = $1
     WHERE id = $2
     RETURNING id, title, is_completed, created_at`,
    [isCompleted, id]
  );
  if (result.rows.length === 0) {
    return null;
  }
  return mapTodoRow(result.rows[0]);
}

export async function deleteTodo(id: number): Promise<boolean> {
  const result = await pool.query('DELETE FROM todo_tasks WHERE id = $1', [id]);
  return (result.rowCount ?? 0) > 0;
}
