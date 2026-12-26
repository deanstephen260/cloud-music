(function () {
  const STORAGE_KEY = 'cm_user_auth';

  const getSavedAuth = () => {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!data || !data.username) return null;
      return data;
    } catch {
      return null;
    }
  };

  const savedAuth = getSavedAuth();
  const isLocallyExpired =
    savedAuth && savedAuth.vip_expire_at && new Date(savedAuth.vip_expire_at).getTime() < Date.now();
  const shouldShowOverlay = !savedAuth || isLocallyExpired;

  const overlay = document.createElement('div');
  overlay.id = 'cm-auth-overlay';
  overlay.style.cssText = `
    position: fixed; inset: 0; z-index: 999999;
    background: rgba(8, 14, 21, 0.88); backdrop-filter: blur(14px);
    display: ${shouldShowOverlay ? 'flex' : 'none'}; align-items: center; justify-content: center;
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
        <div id="cm-renew-tip" style="font-size: 13px; color: #94a3b8; margin-bottom: 14px;">会员未激活或已到期，请输入新卡密激活</div>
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

  let pendingUser = savedAuth?.username || '';
  let pendingPass = savedAuth?.password || '';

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

  if (isLocallyExpired) {
    if (pendingUser && pendingPass) {
      switchView('renew', '会员已到期，请输入新卡密续费');
    } else {
      localStorage.removeItem(STORAGE_KEY);
      switchView('login');
    }
  }

  document.getElementById('cm-go-reg').onclick = () => switchView('reg');
  document.getElementById('cm-go-login').onclick = () => switchView('login');
  document.getElementById('cm-btn-logout').onclick = () => {
    localStorage.removeItem(STORAGE_KEY);
    pendingUser = '';
    pendingPass = '';
    switchView('login');
  };

  const callAuth = async (payload) => {
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || !data.ok) {
      throw new Error((data && data.error) || '请求失败，请检查账号或卡密');
    }
    return data;
  };

  // 登录（对接 /api/auth，兼容所有老号 PBKDF2 / SHA-256）
  document.getElementById('cm-btn-login').onclick = async () => {
    const username = document.getElementById('cm-login-user').value.trim();
    const password = document.getElementById('cm-login-pass').value.trim();
    if (!username || !password) return showErr('请输入账号和密码');
    showErr('');
    try {
      const data = await callAuth({ action: 'login', username, password });
      if (!data.is_vip) {
        pendingUser = username;
        pendingPass = password;
        switchView('renew', '该账号会员未激活或已到期，请输入卡密激活');
        return;
      }
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          username: data.username,
          password,
          is_vip: true,
          vip_expire_at: data.vip_expire_at || '',
        })
      );
      overlay.style.display = 'none';
      location.reload();
    } catch (e) {
      showErr(e.message);
    }
  };

  // 注册并激活卡密（强制校验卡密）
  document.getElementById('cm-btn-reg').onclick = async () => {
    const username = document.getElementById('cm-reg-user').value.trim();
    const password = document.getElementById('cm-reg-pass').value.trim();
    const code = document.getElementById('cm-reg-code').value.trim();
    if (!username || !password || !code) return showErr('请填写完整账号、密码和卡密');
    showErr('');
    try {
      const data = await callAuth({ action: 'register', username, password, code });
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          username: data.username,
          password,
          is_vip: true,
          vip_expire_at: data.vip_expire_at || '',
        })
      );
      overlay.style.display = 'none';
      location.reload();
    } catch (e) {
      showErr(e.message);
    }
  };

  // 到期续费
  document.getElementById('cm-btn-renew').onclick = async () => {
    const code = document.getElementById('cm-renew-code').value.trim();
    if (!code) return showErr('请输入新卡密');
    if (!pendingUser || !pendingPass) return switchView('login');
    showErr('');
    try {
      const data = await callAuth({ action: 'redeem', username: pendingUser, password: pendingPass, code });
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          username: pendingUser,
          password: pendingPass,
          is_vip: true,
          vip_expire_at: data.vip_expire_at || '',
        })
      );
      overlay.style.display = 'none';
      location.reload();
    } catch (e) {
      showErr(e.message);
    }
  };

  // 已登录用户静默校验封禁与到期状态
  if (savedAuth && !isLocallyExpired && savedAuth.password) {
    callAuth({ action: 'login', username: savedAuth.username, password: savedAuth.password })
      .then((data) => {
        if (!data.is_vip) {
          pendingUser = savedAuth.username;
          pendingPass = savedAuth.password;
          switchView('renew', '会员已到期，请输入新卡密续费');
        }
      })
      .catch(() => {
        localStorage.removeItem(STORAGE_KEY);
        switchView('login');
      });
  }
})();
