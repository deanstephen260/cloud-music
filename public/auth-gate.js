(function () {
  const STORAGE_KEY = 'cm_user_auth';
  const hasSavedAuth = !!localStorage.getItem(STORAGE_KEY);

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
    if (view === 'login') document.getElementById('cm-title').textContent = '会员登录';
    if (view === 'reg') document.getElementById('cm-title').textContent = '注册并激活';
    if (view === 'renew') {
      document.getElementById('cm-title').textContent = '会员续费';
      if (tip) document.getElementById('cm-renew-tip').textContent = tip;
    }
  };

  const pauseAllAudio = () => {
    document.querySelectorAll('audio, video').forEach((el) => el.pause());
  };

  const apiCall = async (payload) => {
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '请求失败');
    return data;
  };

  const verifySession = async () => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      pauseAllAudio();
      overlay.style.display = 'flex';
      return;
    }
    try {
      const { username, password } = JSON.parse(saved);
      const data = await apiCall({ action: 'login', username, password });
      if (data.is_vip) {
        overlay.style.display = 'none';
      } else {
        pauseAllAudio();
        overlay.style.display = 'flex';
        switchView('renew', `账号 ${username} 会员已到期，请输入卡密激活`);
      }
    } catch (e) {
      localStorage.removeItem(STORAGE_KEY);
      pauseAllAudio();
      overlay.style.display = 'flex';
      switchView('login');
      showErr(e.message);
    }
  };

  document.getElementById('cm-go-reg').onclick = () => switchView('reg');
  document.getElementById('cm-go-login').onclick = () => switchView('login');

  // 登录
  document.getElementById('cm-btn-login').onclick = async () => {
    showErr('');
    const username = document.getElementById('cm-login-user').value.trim();
    const password = document.getElementById('cm-login-pass').value.trim();
    try {
      const data = await apiCall({ action: 'login', username, password });
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ username, password }));
      if (data.is_vip) {
        location.reload();
      } else {
        switchView('renew', `账号 ${username} 未开通会员或已到期，请输入卡密激活`);
      }
    } catch (e) { showErr(e.message); }
  };

  // 注册并一步激活卡密
  document.getElementById('cm-btn-reg').onclick = async () => {
    showErr('');
    const username = document.getElementById('cm-reg-user').value.trim();
    const password = document.getElementById('cm-reg-pass').value.trim();
    const code = document.getElementById('cm-reg-code').value.trim();
    if (!username || !password || !code) {
      return showErr('请完整填写账号、密码和卡密');
    }
    try {
      await apiCall({ action: 'register', username, password });
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ username, password }));
      await apiCall({ action: 'redeem', username, password, code });
      location.reload();
    } catch (e) {
      // 如果账号已建好但卡密填错，直接切到续费框让用户重填卡密
      if (localStorage.getItem(STORAGE_KEY)) {
        switchView('renew', `账号 ${username} 已注册，请重新输入有效卡密激活`);
      }
      showErr(e.message);
    }
  };

  // 到期续费
  document.getElementById('cm-btn-renew').onclick = async () => {
    showErr('');
    const code = document.getElementById('cm-renew-code').value.trim();
    const { username, password } = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    try {
      await apiCall({ action: 'redeem', username, password, code });
      location.reload();
    } catch (e) { showErr(e.message); }
  };

  document.getElementById('cm-btn-logout').onclick = () => {
    localStorage.removeItem(STORAGE_KEY);
    switchView('login');
  };

  verifySession();
  setInterval(verifySession, 60000);
})();
