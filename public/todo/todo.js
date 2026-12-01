class TodoApi {
  constructor(baseUrl = '/api/v1/todos') {
    this.baseUrl = baseUrl;
  }

  async list() {
    const res = await fetch(this.baseUrl);
    const body = await res.json();
    if (!res.ok) {
      throw new Error(body?.message || 'TODO一覧の取得に失敗しました。');
    }
    return body.data;
  }

  async create(title) {
    const res = await fetch(this.baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    });
    const body = await res.json();
    if (!res.ok) {
      throw new Error(body?.message || 'TODOの登録に失敗しました。');
    }
    return body.data;
  }

  async update(id, isCompleted) {
    const res = await fetch(`${this.baseUrl}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isCompleted }),
    });
    const body = await res.json();
    if (!res.ok) {
      throw new Error(body?.message || 'TODOの更新に失敗しました。');
    }
    return body.data;
  }

  async delete(id) {
    const res = await fetch(`${this.baseUrl}/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.status === 204) {
      return;
    }
    let message = 'TODOの削除に失敗しました。';
    try {
      const body = await res.json();
      if (body?.message) message = body.message;
    } catch {
      // ignore parse failure
    }
    throw new Error(message);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const api = new TodoApi();
  const form = document.getElementById('todo-form');
  const titleInput = document.getElementById('todo-title');
  const submitBtn = document.getElementById('todo-submit');
  const errorBox = document.getElementById('todo-error');
  const listEl = document.getElementById('todo-list');
  const emptyEl = document.getElementById('todo-empty');

  function showError(msg) {
    if (!msg) {
      errorBox.textContent = '';
      errorBox.classList.add('hidden');
      return;
    }
    errorBox.textContent = msg;
    errorBox.classList.remove('hidden');
  }

  function renderTodos(items) {
    listEl.innerHTML = '';
    if (!items || items.length === 0) {
      emptyEl.classList.remove('hidden');
      return;
    }
    emptyEl.classList.add('hidden');

    for (const item of items) {
      const li = document.createElement('li');
      li.className =
        'flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3';

      const left = document.createElement('label');
      left.className = 'flex items-center gap-3 cursor-pointer flex-1 min-w-0';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = Boolean(item.isCompleted);
      checkbox.className = 'h-4 w-4 rounded border-slate-300 text-blue-600';
      checkbox.addEventListener('change', async () => {
        showError('');
        checkbox.disabled = true;
        try {
          await api.update(item.id, checkbox.checked);
          await reload();
        } catch (err) {
          checkbox.checked = !checkbox.checked;
          showError(err.message);
        } finally {
          checkbox.disabled = false;
        }
      });

      const span = document.createElement('span');
      span.className = item.isCompleted
        ? 'line-through text-slate-400 break-all'
        : 'text-slate-800 break-all';
      span.textContent = item.title;

      left.appendChild(checkbox);
      left.appendChild(span);

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className =
        'rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50';
      delBtn.textContent = '削除';
      delBtn.addEventListener('click', async () => {
        showError('');
        delBtn.disabled = true;
        try {
          await api.delete(item.id);
          await reload();
        } catch (err) {
          showError(err.message);
          delBtn.disabled = false;
        }
      });

      li.appendChild(left);
      li.appendChild(delBtn);
      listEl.appendChild(li);
    }
  }

  async function reload() {
    try {
      const items = await api.list();
      renderTodos(items);
    } catch (err) {
      showError(err.message);
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showError('');
    submitBtn.disabled = true;
    try {
      await api.create(titleInput.value);
      titleInput.value = '';
      await reload();
    } catch (err) {
      showError(err.message);
    } finally {
      submitBtn.disabled = false;
    }
  });

  reload();
});
