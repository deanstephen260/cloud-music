(function () {
  const STORAGE_KEY = 'cm_user_auth';
  const hasSavedAuth = !!localStorage.getItem(STORAGE_KEY);

  // 创建全屏拦截遮罩（本地已有登录记录时默认隐藏，避免刷新闪屏）
  const overlay = document.createElement('div');
  overlay.id = 'cm-auth-overlay';
  overlay.style.cssText = `
    position: fixed; inset: 0; z-index: 999999;
    background: rgba(10, 14, 23, 0.96); backdrop-filter: blur(12px);
    display: ${hasSavedAuth ? 'none' : 'flex'}; align-items: center; justify-content: center;
    font-family: system-ui, -apple-system, sans-serif; color: #fff;
  `;

  overlay.innerHTML = `
    <div style="width: 360px; max-width: 90vw; background: #161d2f; padding: 28px; border-radius: 14px; border: 1px solid #2a3550; box-shadow: 0 20px 50px rgba(0,0,0,0.6);">
      <h2 id="cm-title" style="margin: 0 0 6px; font-size: 20px; text-align: center;">会员登录 / 卡密激活</h2>
      <p id="cm-desc" style="margin: 0 0 20px; font-size: 13px; color: #94a3b8; text-align: center;">请登录并激活卡密后使用完整听歌功能</p>
      <div id="cm-err" style="display:none; background:#7f1d1d; color:#fecaca; padding:8px 12px; border-radius:6px; font-size:13px; margin-bottom:14px;"></div>

      <div id="cm-login-box">
        <input id="cm-user" placeholder="输入账号" style="width:100%;box-sizing:border-box;padding:10px 12px;margin-bottom:12px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#fff;outline:none;">
        <input id="cm-pass" type="password" placeholder="输入密码" style="width:100%;box-sizing:border-box;padding:10px 12px;margin-bottom:16px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#fff;outline:none;">
        <div style="display:flex; gap:10px;">
          <button id="cm-btn-login" style="flex:1;padding:10px;border:none;border-radius:8px;background:#2563eb;color:#fff;font-weight:600;cursor:pointer;">登录</button>
          <button id="cm-btn-reg" style="flex:1;padding:10px;border:1px solid #475569;border-radius:8px;background:transparent;color:#e2e8f0;cursor:pointer;">注册新账号</button>
        </div>
      </div>

      <div id="cm-redeem-box" style="display:none;">
        <input id="cm-code" placeholder="输入卡密激活会员" style="width:100%;box-sizing:border-box;padding:10px 12px;margin-bottom:14px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#fff;outline:none;">
        <button id="cm-btn-redeem" style="width:100%;padding:10px;border:none;border-radius:8px;background:#7c3aed;color:#fff;font-weight:600;cursor:pointer;margin-bottom:10px;">立即兑换卡密</button>
        <button id="cm-btn-logout" style="width:100%;padding:8px;border:none;background:transparent;color:#94a3b8;font-size:13px;cursor:pointer;">切换账号</button>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  const showErr = (msg) => {
    const el = document.getElementById('cm-err');
    el.textContent = msg;
    el.style.display = msg ? 'block' : 'none';
  };

  const pauseAllAudio = () => {
    document.querySelectorAll('audio, video').forEach((el) => el.pause());
  };

  const lockToRedeem = (msg) => {
    pauseAllAudio();
    overlay.style.display = 'flex';
    document.getElementById('cm-login-box').style.display = 'none';
    document.getElementById('cm-redeem-box').style.display = 'block';
    document.getElementById('cm-desc').textContent = msg || '您的会员尚未激活或已到期，请输入卡密续费';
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
        lockToRedeem(`账号 ${username} 会员已到期，请输入卡密激活`);
      }
    } catch (e) {
      localStorage.removeItem(STORAGE_KEY);
      pauseAllAudio();
      overlay.style.display = 'flex';
      showErr(e.message);
    }
  };

  document.getElementById('cm-btn-login').onclick = async () => {
    showErr('');
    const username = document.getElementById('cm-user').value.trim();
    const password = document.getElementById('cm-pass').value.trim();
    try {
      const data = await apiCall({ action: 'login', username, password });
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ username, password }));
      if (data.is_vip) {
        location.reload(); // 登录成功自动刷新，确保搜索与播放组件完全就绪
      } else {
        lockToRedeem(`账号 ${username} 未开通会员，请输入卡密激活`);
      }
    } catch (e) { showErr(e.message); }
  };

  document.getElementById('cm-btn-reg').onclick = async () => {
    showErr('');
    const username = document.getElementById('cm-user').value.trim();
    const password = document.getElementById('cm-pass').value.trim();
    try {
      await apiCall({ action: 'register', username, password });
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ username, password }));
      lockToRedeem(`注册成功！请输入卡密激活账号 ${username}`);
    } catch (e) { showErr(e.message); }
  };

  document.getElementById('cm-btn-redeem').onclick = async () => {
    showErr('');
    const code = document.getElementById('cm-code').value.trim();
    const { username, password } = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    try {
      await apiCall({ action: 'redeem', username, password, code });
      location.reload(); // 兑换成功自动刷新，进去直接就能听歌和搜索
    } catch (e) { showErr(e.message); }
  };

  document.getElementById('cm-btn-logout').onclick = () => {
    localStorage.removeItem(STORAGE_KEY);
    location.reload();
  };

  // 页面加载时静默校验，之后每 60 秒自动核验一次到期/封禁状态
  verifySession();
  setInterval(verifySession, 60000);
})();
