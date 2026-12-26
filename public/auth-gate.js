(function () {
  const STORAGE_KEY = 'cm_user_auth';

  const getSavedAuth = () => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    } catch {
      return null;
    }
  };

  const hasSavedAuth = !!getSavedAuth();

  const overlay = document.createElement('div');
  overlay.id = 'cm-auth-overlay';
  overlay.style.cssText = `
    position: fixed; inset: 0; z-index: 999999;
    background: rgba(8, 14, 21, 0.88); backdrop-filter: blur(14px);
    display: ${hasSavedAuth ? 'none' : 'flex'}; align-items: center; justify-content: center;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, sans-serif; color: #e2e8f0;
  `;

  const inputStyle = `
    width: 100%; box-sizing: border-box; padding: 12px 14px; margin-bottom: 14px;
    border-radius: 10px; border: 1px solid rgba(148, 163, 184, 0.25);
    background: #0d161f; color: #f8fafc; font-size: 14px; outline: none;
  `;
  const primaryBtn = `
    padding: 9px 18px; border: none; border-radius: 8px;
    background: #8ce0c3; color: #0f172a; font-size: 14px; font-weight: 600; cursor: pointer;
  `;
  const secondaryBtn = `
    padding: 9px 18px; border: 1px solid rgba(148, 163, 184, 0.35); border-radius: 8px;
    background: rgba(255, 255, 255, 0.04); color: #e2e8f0; font-size: 14px; cursor: pointer;
  `;

  overlay.innerHTML = `
    <div style="width: 380px; max-width: 90vw; background: #121e28; padding: 28px; border-radius: 16px; border: 1px solid rgba(148, 163, 184, 0.22); box-shadow: 0 24px 60px rgba(0,0,0,0.65);">
      <div id="cm-title" style="font-size: 16px; font-weight: 600; color: #f1f5f9; margin-bottom: 20px;">会员登录</div>
      <div id="cm-err" style="display:none; background: rgba(185, 28, 28, 0.25); border: 1px solid rgba(248, 113, 113, 0.4); color: #fecaca; padding: 8px 12px; border-radius: 8px; font-size: 13px; margin-bottom: 14px;"></div>

      <!-- 登录视图 -->
      <div id="cm-login-box">
        <input id="cm-login-user" placeholder="账号" style="${inputStyle}">
        <input id="cm-login-pass" type="password" placeholder="密码" style="${inputStyle}">
        <div style="display: flex; gap: 10px; margin-top: 6px;">
          <button id="cm-btn-login" style="${primaryBtn}">登录</button>
          <button id="cm-go-reg" style="${secondaryBtn}">注册</button>
        </div>
      </div>

      <!-- 注册并激活视图 -->
      <div id="cm-reg-box" style="display:none;">
        <input id="cm-reg-user" placeholder="账号" style="${inputStyle}">
        <input id="cm-reg-pass" type="password" placeholder="密码" style="${inputStyle}">
        <input id="cm-reg-code" placeholder="卡密" style="${inputStyle}">
        <div style="display: flex; gap: 10px; margin-top: 6px;">
          <button id="cm-btn-reg" style="${primaryBtn}">注册</button>
          <button id="cm-go-login" style="${secondaryBtn}">返回登录</button>
        </div>
      </div>

      <!-- 到期续费视图 -->
      <div id="cm-renew-box" style="display:none;">
        <div id="cm-renew-tip" style="font-size: 13px; color: #94a3b8; margin-bottom: 14px;">会员已到期，请输入新卡密续费</div>
        <input id="cm-renew-code" placeholder="卡密" style="${inputStyle}">
        <div style="display: flex; gap: 10px; margin-top: 6px;">
          <button id="cm-btn-renew" style="${primaryBtn}">激活</button>
          <button id="cm-btn-logout" style="${secondaryBtn}">返回登录</button>
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const showErr = (msg) => {
    const el = document.getElementById('cm-err');
    el.textContent = msg;
    el.style.display = msg ? 'block' : 'none';
  };

  const switchView = (view, tip) => {
    showErr('');
    document.getElementById('cm-login-box').style.display = view === 'login' ? 'block' : 'none';
    document.getElementById('cm-reg-box').style.display = view === 'reg' ? 'block' : 'none';
    document.getElementById('cm-renew-box').style.display = view === 'renew' ? 'block' : 'none';
    const titleMap = { login: '会员登录', reg: '注册并激活', renew: '会员续费' };
    document.getElementById('cm-title').textContent = titleMap[view] || '会员登录';
    if (tip) document.getElementById('cm-renew-tip').textContent = tip;
    overlay.style.display = 'flex';
  };

  document.getElementById('cm-go-reg').onclick = () => switchView('reg');
  document.getElementById('cm-go-login').onclick = () => switchView('login');
  document.getElementById('cm-btn-logout').onclick = () => {
    localStorage.removeItem(STORAGE_KEY);
    switchView('login');
  };

  const postJson = async (url, body) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      throw new Error(data.error || data.message || '请求失败，请重试');
    }
    return data;
  };

  // 登录
  document.getElementById('cm-btn-login').onclick = async () => {
    const username = document.getElementById('cm-login-user').value.trim();
    const password = document.getElementById('cm-login-pass').value.trim();
    if (!username || !password) return showErr('请输入账号和密码');
    showErr('');
    try {
      const data = await postJson('/api/auth/login', { username, password });
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ username, token: data.token || '', expiresAt: data.expiresAt || '' }));
      overlay.style.display = 'none';
      location.reload();
    } catch (e) {
      if (String(e.message).includes('到期') || String(e.message).includes('过期')) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({ username }));
        switchView('renew', e.message);
      } else {
        showErr(e.message);
      }
    }
  };

  // 注册并激活卡密
  document.getElementById('cm-btn-reg').onclick = async () => {
    const username = document.getElementById('cm-reg-user').value.trim();
    const password = document.getElementById('cm-reg-pass').value.trim();
    const code = document.getElementById('cm-reg-code').value.trim();
    if (!username || !password || !code) return showErr('请填写完整账号、密码和卡密');
    showErr('');
    try {
      const data = await postJson('/api/auth/register', { username, password, code, cardCode: code });
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ username, token: data.token || '', expiresAt: data.expiresAt || '' }));
      overlay.style.display = 'none';
      location.reload();
    } catch (e) {
      showErr(e.message);
    }
  };

  // 到期续费
  document.getElementById('cm-btn-renew').onclick = async () => {
    const code = document.getElementById('cm-renew-code').value.trim();
    const saved = getSavedAuth() || {};
    if (!code) return showErr('请输入新卡密');
    showErr('');
    try {
      const data = await postJson('/api/auth/renew', { username: saved.username, code, cardCode: code });
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...saved, token: data.token || saved.token || '', expiresAt: data.expiresAt || '' }));
      overlay.style.display = 'none';
      location.reload();
    } catch (e) {
      showErr(e.message);
    }
  };

  // 已登录时静默校验状态
  if (hasSavedAuth) {
    const saved = getSavedAuth();
    fetch('/api/auth/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: saved?.username, token: saved?.token }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data && data.expired) {
          switchView('renew', '会员已到期，请输入新卡密续费');
        } else if (data && data.valid === false) {
          localStorage.removeItem(STORAGE_KEY);
          switchView('login');
        }
      })
      .catch(() => {});
  }
})();
