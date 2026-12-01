class AiV2Api {
  constructor(baseUrl = '/api/ai/v2/conversations') {
    this.baseUrl = baseUrl;
  }

  async listConversations() {
    const res = await fetch(this.baseUrl);
    const body = await res.json();
    if (!res.ok) {
      throw new Error(body?.message || `会話一覧の取得に失敗しました (HTTP ${res.status})`);
    }
    return body.items || [];
  }

  async createConversation(title) {
    const res = await fetch(this.baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title }),
    });
    const body = await res.json();
    if (res.status !== 201) {
      throw new Error(body?.message || `会話の作成に失敗しました (HTTP ${res.status})`);
    }
    return body.item;
  }

  async listTurns(conversationId) {
    const res = await fetch(`${this.baseUrl}/${encodeURIComponent(conversationId)}/turns`);
    const body = await res.json();
    if (!res.ok) {
      throw new Error(body?.message || `履歴の取得に失敗しました (HTTP ${res.status})`);
    }
    return body.items || [];
  }

  async postTurn(conversationId, prompt) {
    const res = await fetch(`${this.baseUrl}/${encodeURIComponent(conversationId)}/turns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt }),
    });
    const body = await res.json();
    if (res.status !== 201) {
      throw new Error(body?.message || `質問の送信に失敗しました (HTTP ${res.status})`);
    }
    return body.item;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const STORAGE_ACTIVE_CONV_KEY = 'ai_v2_selected_conversation_id';
  const api = new AiV2Api();

  const statusBadge = document.getElementById('v2-global-status');
  const errorBanner = document.getElementById('v2-error-banner');

  const createForm = document.getElementById('v2-create-form');
  const titleInput = document.getElementById('v2-title-input');
  const createBtn = document.getElementById('v2-create-btn');
  const refreshBtn = document.getElementById('v2-refresh-btn');
  const convEmpty = document.getElementById('v2-conv-empty');
  const convList = document.getElementById('v2-conv-list');

  const activeTitle = document.getElementById('v2-active-title');
  const activeMeta = document.getElementById('v2-active-meta');
  const turnsContainer = document.getElementById('v2-turns-container');
  const turnsPlaceholder = document.getElementById('v2-turns-placeholder');
  const turnsList = document.getElementById('v2-turns-list');

  const turnForm = document.getElementById('v2-turn-form');
  const promptInput = document.getElementById('v2-prompt-input');
  const promptCount = document.getElementById('v2-prompt-count');
  const sendBtn = document.getElementById('v2-send-btn');

  let conversations = [];
  let selectedConversationId = null;
  let isBusy = false;

  function countCodePoints(str) {
    return [...str].length;
  }

  function updatePromptCount() {
    const len = countCodePoints(promptInput.value.trim());
    promptCount.textContent = `${len} / 2,000`;
  }

  function setError(message) {
    if (!message) {
      errorBanner.textContent = '';
      errorBanner.classList.add('hidden');
      return;
    }
    errorBanner.textContent = message;
    errorBanner.classList.remove('hidden');
  }

  function setStatus(text, isLoading = false) {
    statusBadge.textContent = text;
    statusBadge.className = isLoading
      ? 'inline-flex items-center self-start sm:self-auto rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800'
      : 'inline-flex items-center self-start sm:self-auto rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600';
  }

  function syncInteractiveState() {
    createBtn.disabled = isBusy;
    refreshBtn.disabled = isBusy;
    const hasActive = selectedConversationId !== null;
    promptInput.disabled = isBusy || !hasActive;
    sendBtn.disabled = isBusy || !hasActive;

    const buttons = convList.querySelectorAll('button');
    buttons.forEach((btn) => {
      btn.disabled = isBusy;
    });
  }

  function renderConversationList() {
    convList.innerHTML = '';
    if (!conversations || conversations.length === 0) {
      convEmpty.classList.remove('hidden');
      return;
    }
    convEmpty.classList.add('hidden');

    for (const conv of conversations) {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      const isSelected = conv.id === selectedConversationId;
      btn.className = isSelected
        ? 'w-full text-left rounded-lg border border-blue-500 bg-blue-50 px-3 py-2.5 transition disabled:opacity-60'
        : 'w-full text-left rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2.5 transition disabled:opacity-60';

      const titleDiv = document.createElement('div');
      titleDiv.className = isSelected
        ? 'text-sm font-semibold text-blue-900 break-words'
        : 'text-sm font-medium text-slate-800 break-words';
      titleDiv.textContent = conv.title;

      const idDiv = document.createElement('div');
      idDiv.className = 'text-xs text-slate-500 mt-0.5';
      idDiv.textContent = `会話ID: ${conv.id}`;

      btn.appendChild(titleDiv);
      btn.appendChild(idDiv);

      btn.addEventListener('click', () => {
        if (isBusy) return;
        selectConversation(conv.id);
      });

      li.appendChild(btn);
      convList.appendChild(li);
    }
  }

  function createTurnElement(turn) {
    const wrapper = document.createElement('div');
    wrapper.className = 'space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4';

    const userHeader = document.createElement('div');
    userHeader.className = 'text-xs font-semibold text-blue-700';
    userHeader.textContent = `あなた（往復 #${turn.id}）`;

    const userBody = document.createElement('p');
    userBody.className = 'text-sm text-slate-900 whitespace-pre-wrap break-words';
    userBody.textContent = turn.prompt;

    const modelHeader = document.createElement('div');
    modelHeader.className = 'text-xs font-semibold text-emerald-700 pt-2';
    modelHeader.textContent = 'Gemini の回答';

    const modelBody = document.createElement('p');
    modelBody.className =
      'text-sm text-slate-800 bg-white rounded-lg border border-slate-200 p-3 whitespace-pre-wrap break-words';
    modelBody.textContent = turn.responseText;

    wrapper.appendChild(userHeader);
    wrapper.appendChild(userBody);
    wrapper.appendChild(modelHeader);
    wrapper.appendChild(modelBody);
    return wrapper;
  }

  function renderTurns(turns) {
    turnsList.innerHTML = '';
    if (!turns || turns.length === 0) {
      turnsPlaceholder.textContent = 'まだやり取りがありません。最初の質問を送信してください。';
      turnsPlaceholder.classList.remove('hidden');
      return;
    }
    turnsPlaceholder.classList.add('hidden');
    for (const turn of turns) {
      turnsList.appendChild(createTurnElement(turn));
    }
    turnsContainer.scrollTop = turnsContainer.scrollHeight;
  }

  async function selectConversation(conversationId) {
    const target = conversations.find((c) => c.id === conversationId);
    if (!target) {
      selectedConversationId = null;
      sessionStorage.removeItem(STORAGE_ACTIVE_CONV_KEY);
      activeTitle.textContent = '会話が選択されていません';
      activeMeta.textContent = '左の一覧から会話を選ぶか、新しい会話を作成してください。';
      turnsList.innerHTML = '';
      turnsPlaceholder.textContent = '会話を選択すると、ここに最新20往復が古い順で表示されます。';
      turnsPlaceholder.classList.remove('hidden');
      renderConversationList();
      syncInteractiveState();
      return;
    }

    selectedConversationId = target.id;
    sessionStorage.setItem(STORAGE_ACTIVE_CONV_KEY, String(target.id));
    activeTitle.textContent = target.title;
    activeMeta.textContent = `会話ID: ${target.id}（表示：最新20往復・古い順 ／ AI送信文脈：最新5往復）`;
    renderConversationList();

    isBusy = true;
    syncInteractiveState();
    setError('');
    setStatus('履歴を取得中...', true);

    try {
      const turns = await api.listTurns(target.id);
      renderTurns(turns);
      setStatus('待機中', false);
    } catch (err) {
      setError(err.message);
      setStatus('履歴取得エラー', false);
    } finally {
      isBusy = false;
      syncInteractiveState();
    }
  }

  async function loadConversationsAndRestore(preferredId = null) {
    isBusy = true;
    syncInteractiveState();
    setError('');
    setStatus('会話一覧を取得中...', true);

    try {
      conversations = await api.listConversations();
      renderConversationList();
      setStatus('待機中', false);
    } catch (err) {
      setError(err.message);
      setStatus('一覧取得エラー', false);
      isBusy = false;
      syncInteractiveState();
      return;
    }

    isBusy = false;
    syncInteractiveState();

    const savedIdRaw = preferredId ?? sessionStorage.getItem(STORAGE_ACTIVE_CONV_KEY);
    const savedId = savedIdRaw ? Number(savedIdRaw) : null;
    if (savedId && conversations.some((c) => c.id === savedId)) {
      await selectConversation(savedId);
    } else if (selectedConversationId && conversations.some((c) => c.id === selectedConversationId)) {
      await selectConversation(selectedConversationId);
    } else {
      selectedConversationId = null;
      renderConversationList();
      syncInteractiveState();
    }
  }

  createForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isBusy) return;

    isBusy = true;
    syncInteractiveState();
    setError('');
    setStatus('会話を作成中...', true);

    try {
      const created = await api.createConversation(titleInput.value);
      titleInput.value = '';
      isBusy = false;
      await loadConversationsAndRestore(created.id);
    } catch (err) {
      // 失敗時は入力を保持して再操作可能に戻す（自動再送なし）
      setError(err.message);
      setStatus('作成失敗（入力内容は保持されています）', false);
      isBusy = false;
      syncInteractiveState();
    }
  });

  turnForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isBusy || selectedConversationId === null) return;

    isBusy = true;
    syncInteractiveState();
    setError('');
    setStatus('Geminiに問い合わせ・保存中...', true);

    try {
      await api.postTurn(selectedConversationId, promptInput.value);
      // 201成功時のみ入力欄をクリアし、最新20往復を再取得して整合を保つ
      promptInput.value = '';
      updatePromptCount();
      const turns = await api.listTurns(selectedConversationId);
      renderTurns(turns);
      setStatus('保存完了 (HTTP 201)', false);
    } catch (err) {
      // 失敗時は入力を残して再操作可能に戻し、自動再送しない
      setError(err.message);
      setStatus('送信失敗（入力内容は保持されています）', false);
    } finally {
      isBusy = false;
      syncInteractiveState();
    }
  });

  refreshBtn.addEventListener('click', () => {
    if (isBusy) return;
    loadConversationsAndRestore();
  });

  promptInput.addEventListener('input', updatePromptCount);
  updatePromptCount();
  loadConversationsAndRestore();
});
