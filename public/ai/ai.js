document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('ai-v1-form');
  const promptEl = document.getElementById('ai-v1-prompt');
  const submitBtn = document.getElementById('ai-v1-submit');
  const statusEl = document.getElementById('ai-v1-status');
  const errorEl = document.getElementById('ai-v1-error');
  const listEl = document.getElementById('ai-v1-list');
  const emptyEl = document.getElementById('ai-v1-empty');

  function setError(message) {
    if (!message) {
      errorEl.textContent = '';
      errorEl.classList.add('hidden');
      return;
    }
    errorEl.textContent = message;
    errorEl.classList.remove('hidden');
  }

  function renderItems(items) {
    listEl.innerHTML = '';
    if (!items || items.length === 0) {
      emptyEl.classList.remove('hidden');
      return;
    }
    emptyEl.classList.add('hidden');

    for (const item of items) {
      const card = document.createElement('div');
      card.className = 'rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2';

      const qLabel = document.createElement('div');
      qLabel.className = 'text-xs font-semibold text-blue-700';
      qLabel.textContent = `質問 #${item.id}`;

      const qText = document.createElement('p');
      qText.className = 'text-sm text-slate-900 whitespace-pre-wrap break-words';
      qText.textContent = item.prompt;

      const aLabel = document.createElement('div');
      aLabel.className = 'text-xs font-semibold text-emerald-700 pt-1';
      aLabel.textContent = 'AIの回答';

      const aText = document.createElement('p');
      aText.className =
        'text-sm text-slate-800 bg-white rounded-md border border-slate-200 p-3 whitespace-pre-wrap break-words';
      aText.textContent = item.responseText;

      card.appendChild(qLabel);
      card.appendChild(qText);
      card.appendChild(aLabel);
      card.appendChild(aText);
      listEl.appendChild(card);
    }
  }

  async function loadHistory() {
    try {
      const res = await fetch('/api/ai/questions');
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body?.message || '履歴の取得に失敗しました。');
      }
      renderItems(body.items || []);
    } catch (err) {
      setError(err.message);
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    setError('');
    submitBtn.disabled = true;
    statusEl.textContent = 'AIに問い合わせ中...';

    try {
      const res = await fetch('/api/ai/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: promptEl.value }),
      });
      const body = await res.json();
      if (res.status !== 201) {
        throw new Error(body?.message || `送信に失敗しました (HTTP ${res.status})`);
      }
      promptEl.value = '';
      statusEl.textContent = '保存完了 (HTTP 201)';
      await loadHistory();
    } catch (err) {
      statusEl.textContent = 'エラーが発生しました（入力内容は保持されています）';
      setError(err.message);
    } finally {
      submitBtn.disabled = false;
    }
  });

  loadHistory();
});
