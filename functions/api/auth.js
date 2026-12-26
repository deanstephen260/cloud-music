export async function onRequestPost(context) {
  const { request, env } = context;
  const headers = { 'Content-Type': 'application/json' };

  try {
    const body = await request.json();
    const { action, username, password, code } = body;

    if (!username || !password) {
      return new Response(JSON.stringify({ error: '请输入账号和密码' }), { status: 400, headers });
    }

    // 1. 注册账号
    if (action === 'register') {
      const exists = await env.DB.prepare('SELECT id FROM users WHERE username = ?').bind(username).first();
      if (exists) {
        return new Response(JSON.stringify({ error: '该账号已被注册' }), { status: 400, headers });
      }
      await env.DB.prepare(
        'INSERT INTO users (username, password, is_vip, is_banned) VALUES (?, ?, 0, 0)'
      ).bind(username, password).run();
      return new Response(JSON.stringify({ ok: true, msg: '注册成功，请登录并兑换卡密' }), { headers });
    }

    // 2. 登录 / 实时校验状态
    const user = await env.DB.prepare('SELECT * FROM users WHERE username = ? AND password = ?')
      .bind(username, password).first();

    if (!user) {
      return new Response(JSON.stringify({ error: '账号或密码错误' }), { status: 401, headers });
    }
    if (user.is_banned === 1) {
      return new Response(JSON.stringify({ error: '该账号已被管理员封禁' }), { status: 403, headers });
    }

    // 3. 兑换卡密
    if (action === 'redeem') {
      if (!code) return new Response(JSON.stringify({ error: '请输入卡密' }), { status: 400, headers });
      const card = await env.DB.prepare('SELECT * FROM card_keys WHERE code = ? AND is_used = 0').bind(code.trim()).first();
      if (!card) {
        return new Response(JSON.stringify({ error: '卡密无效或已被使用' }), { status: 400, headers });
      }

      // 计算新的到期时间（未过期则顺延，已过期从现在算起）
      const now = Date.now();
      const currentExpire = user.vip_expire_at ? new Date(user.vip_expire_at).getTime() : 0;
      const baseTime = currentExpire > now ? currentExpire : now;
      const newExpire = new Date(baseTime + card.days * 86400000).toISOString();

      await env.DB.batch([
        env.DB.prepare('UPDATE card_keys SET is_used = 1, used_by = ?, used_at = CURRENT_TIMESTAMP WHERE code = ?')
          .bind(username, card.code),
        env.DB.prepare('UPDATE users SET is_vip = 1, vip_expire_at = ? WHERE id = ?')
          .bind(newExpire, user.id)
      ]);

      return new Response(JSON.stringify({ ok: true, is_vip: true, vip_expire_at: newExpire }), { headers });
    }

    // 4. 返回当前会员是否有效（以 Cloudflare 服务器时间为准）
    const isValidVip = user.is_vip === 1 && user.vip_expire_at && new Date(user.vip_expire_at).getTime() > Date.now();
    return new Response(JSON.stringify({
      ok: true,
      username: user.username,
      is_vip: isValidVip,
      vip_expire_at: user.vip_expire_at
    }), { headers });

  } catch (err) {
    return new Response(JSON.stringify({ error: '服务器错误: ' + err.message }), { status: 500, headers });
  }
}
