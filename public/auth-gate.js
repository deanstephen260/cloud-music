(() => {
  const css = document.createElement('style');
  css.textContent = `


  .tjt-dialog{background:#142332;color:#eef7ff;border:1px solid #375662;border-radius:18px;padding:24px;width:min(420px,90vw);max-height:85vh;overflow:auto;font:15px system-ui;box-sizing:border-box}
  .tjt-dialog::backdrop{background:#071019df;backdrop-filter:blur(8px)}
  .tjt-dialog input{display:block;width:100%;box-sizing:border-box;margin:12px 0;padding:12px;background:#0b1825;color:white;border:1px solid #486274;border-radius:9px}
  .tjt-dialog button{background:#193a45;color:#effcff;border:1px solid #527682;border-radius:9px;padding:9px 13px;cursor:pointer}
  .tjt-dialog button[type=submit]{background:#91e2c8;color:#0d2630;font-weight:700}
  .tjt-actions{display:flex;gap:10px;flex-wrap:wrap}
  #tjt-catalog{width:min(780px,92vw)}
  #tjt-results li{padding:12px 0;border-bottom:1px solid #365262;display:flex;gap:12px;justify-content:space-between}
  #tjt-results a{color:#9de8cf;flex-shrink:0}
  #tjt-error{color:#ffc5ad;min-height:20px}
  `;
  document.head.append(css);
  document.body.insertAdjacentHTML('afterbegin', `
  <dialog class="tjt-dialog" id="tjt-auth">
    <form id="tjt-form"><h2 id="tjt-title">会员登录</h2>
    <p id="tjt-error" role="status"></p>
    <input name="username" required maxlength="64" autocomplete="username" placeholder="账号" aria-label="账号">
    <input name="password" required maxlength="256" type="password" autocomplete="current-password" placeholder="密码" aria-label="密码">
    <div id="tjt-code-wrap" hidden><input name="code" maxlength="128" placeholder="卡密" aria-label="卡密"></div>
    <div class="tjt-actions"><button type="submit" id="tjt-submit">登录</button><button type="button" id="tjt-switch">注册</button><button type="button" id="tjt-close" hidden>返回播放器</button></div>
    </form>
  </dialog>`);
  const find = id => document.getElementById('tjt-' + id);
  const form = find('form'), auth = find('auth');
  const code = form.elements.code;
  let mode = 'login', active = null, credentials = null;
  function setMode(next, message = '') {
    mode = next;
    find('title').textContent = {login:'会员登录',register:'注册并激活',redeem:'会员续期'}[next];
    find('submit').textContent = {login:'登录',register:'注册',redeem:'确认续期'}[next];
    find('switch').textContent = next === 'login' ? '注册' : '返回登录';
    form.elements.password.autocomplete = next === 'register' ? 'new-password' : 'current-password';
    find('code-wrap').hidden = next === 'login';
    code.required = next !== 'login';
    if (!code.required) code.value = '';
    find('error').textContent = message;
    find('close').hidden = !active;
  }
  async function call(payload) {
    const response = await fetch('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || '服务器暂时不可用');
    return result;
  }
  function accept(result, payload) {
    active = result.username || payload.username;
    credentials = { username:payload.username, password:payload.password };
    form.reset();
    auth.close();
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const submit = find('submit');
    if (submit.disabled) return;
    const payload = { action:mode, username:form.elements.username.value.trim(), password:form.elements.password.value, code:code.value.trim() };
    submit.disabled = true;
    find('switch').disabled = true;
    try {
      const result = await call(payload);
      if (result.is_vip) accept(result,payload);
      else setMode('redeem','此账号的会员未激活或已到期，请在下方填入卡密。');
    } catch (error) { find('error').textContent = error.message; }
    finally { submit.disabled = false; find('switch').disabled = false; }
  });
  function openAuth() {
    document.querySelectorAll('audio,video').forEach(media => media.pause());
    form.reset();
    setMode('login');
    if (!auth.open) auth.showModal();
  }
  find('switch').onclick = () => setMode(mode === 'login' ? 'register' : 'login');
  find('close').onclick = () => auth.close();
  auth.addEventListener('cancel', event => { if (!active) event.preventDefault(); });
  let old;
  try { old = JSON.parse(localStorage.getItem('cm_user_auth') || 'null'); localStorage.removeItem('cm_user_auth'); } catch {}
  openAuth();
  if (old?.username && old?.password) {
    form.elements.username.value = old.username;
    form.elements.password.value = old.password;
  }
  setInterval(async () => {
    const current = credentials;
    if (!current || auth.open) return;
    try {
      const result = await call({...current,action:'login'});
      if (!result.is_vip && current === credentials) {
        active = credentials = null;
        openAuth();
        form.elements.username.value = current.username;
        setMode('redeem','会员已到期，请填写账号、密码和卡密。');
      }
    } catch { /* Allow retries when connectivity is interrupted. */ }
  },60000);
})();