export async function onRequestPost(context) {
  const { request, env } = context;
  const headers = { 'Content-Type': 'application/json' };

  try {
    const body = await request.json();
    const { action, username, password, code } = body;

    if (typeof username !== 'string' || typeof password !== 'string' || !username || !password || username.length > 64 || password.length > 256) {
      return new Response(JSON.stringify({ error: '请输入账号和密码' }), { status: 400, headers });
    }

    // 1. 注册账号（写入 password_hash）
    if (action === 'register') {
      const exists = await env.DB.prepare('SELECT id FROM users WHERE username = ?').bind(username).first();
      if (exists) {
        return new Response(JSON.stringify({ error: '该账号已被注册' }), { status: 400, headers });
      }
      if (typeof code !== 'string' || !code.trim()) {
        return new Response(JSON.stringify({ error: '请输入卡密' }), { status: 400, headers });
      }
      const key = code.trim();
      const [created] = await env.DB.batch([
        env.DB.prepare(`INSERT INTO users (username, password_hash, is_vip, vip_expire_at)
          SELECT ?, ?, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+' || days || ' days')
          FROM card_keys WHERE code = ? AND is_used = 0 AND days > 0`).bind(username, await passwordRecord(password), key),
        env.DB.prepare('UPDATE card_keys SET is_used=1, used_by=?, used_at=CURRENT_TIMESTAMP WHERE code=? AND is_used=0 AND changes()=1').bind(username,key),
      ]);
      if (!created.meta.changes) {
        return new Response(JSON.stringify({ error: '卡密无效或已被使用' }), { status: 400, headers });
      }
      return new Response(JSON.stringify({ ok: true, username, is_vip: true }), { headers });
    }

    // 2. 登录 / 实时校验状态
    const user = await env.DB.prepare('SELECT * FROM users WHERE username = ?')
      .bind(username).first();

    if (!user || !(await passwordMatches(password, user.password_hash))) {
      return new Response(JSON.stringify({ error: '账号或密码错误' }), { status: 401, headers });
    }
    if (user.is_banned === 1) {
      return new Response(JSON.stringify({ error: '该账号已被管理员封禁' }), { status: 403, headers });
    }

    if (action === 'redeem') {
      if (!code) return new Response(JSON.stringify({ error: '请输入卡密' }), { status: 400, headers });
      const card = await env.DB.prepare('SELECT * FROM card_keys WHERE code = ? AND is_used = 0').bind(code.trim()).first();
      if (!card) {
        return new Response(JSON.stringify({ error: '卡密无效或已被使用' }), { status: 400, headers });
      }

      const now = Date.now();
      const currentExpire = user.vip_expire_at ? new Date(user.vip_expire_at).getTime() : 0;
      const baseTime = currentExpire > now ? currentExpire : now;
      const newExpire = new Date(baseTime + card.days * 86400000).toISOString();

      const [claimed] = await env.DB.batch([
        env.DB.prepare('UPDATE card_keys SET is_used = 1, used_by = ?, used_at = CURRENT_TIMESTAMP WHERE code = ? AND is_used = 0')
          .bind(username, card.code),
        env.DB.prepare('UPDATE users SET is_vip = 1, vip_expire_at = ? WHERE id = ? AND changes() = 1')
          .bind(newExpire, user.id)
      ]);

      if (!claimed.meta.changes) return new Response(JSON.stringify({ error: '卡密已被使用' }), { status: 400, headers });
      return new Response(JSON.stringify({ ok: true, is_vip: true, vip_expire_at: newExpire }), { headers });
    }

    // 4. 返回当前会员是否有效
    const isValidVip = user.is_vip === 1 && user.vip_expire_at && new Date(user.vip_expire_at).getTime() > Date.now();
    return new Response(JSON.stringify({
      ok: true,
      username: user.username,
      is_vip: isValidVip,
      vip_expire_at: user.vip_expire_at
    }), { headers });

  } catch (err) {
    return new Response(JSON.stringify({ error: '服务器暂时不可用' }), { status: 500, headers });
  }
}
const hex = bytes => Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
const encode = text => new TextEncoder().encode(text);
async function passwordRecord(password, salt = crypto.randomUUID()) {
  const key = await crypto.subtle.importKey('raw', encode(password), 'PBKDF2', false, ['deriveBits']);
  const digest = await crypto.subtle.deriveBits({name:'PBKDF2', salt:encode(salt), iterations:100000, hash:'SHA-256'}, key, 256);
  return 'pbkdf2$' + salt + '$' + hex(digest);
}
async function passwordMatches(password, record) {
  if (record.startsWith('pbkdf2$')) return record === await passwordRecord(password, record.split('$')[1]);
  return /^[0-9a-f]{64}$/.test(record) ? record === hex(await crypto.subtle.digest('SHA-256', encode(password))) : record === password;
}

export async function onRequestGet({ request }) {
  const query = new URL(request.url).searchParams.get('q')?.trim();
  if (!query || query.length > 100) return Response.json({error:'请输入搜索词'}, {status:400});
  const endpoint = new URL('https://itunes.apple.com/search');
  endpoint.search = new URLSearchParams({term:query, country:'cn', media:'music', entity:'song', limit:'80'});
  try {
    const response = await fetch(endpoint, {signal:AbortSignal.timeout(6000), cf:{cacheTtl:300,cacheEverything:true}});
    if (!response.ok) throw new Error('Catalog unavailable');
    const {results} = await response.json();
    const tracks = results.flatMap(track => {
      if (typeof track.trackViewUrl !== 'string' || !/^https:\/\/(music|itunes)\.apple\.com\//.test(track.trackViewUrl)) return [];
      return [{title:track.trackName, artist:track.artistName, url:track.trackViewUrl}];
    });
    return Response.json({tracks});
  } catch {
    const q = encodeURIComponent(query);
    return Response.json({tracks:[
      {title:query,artist:'Apple Music 搜索',url:'https://music.apple.com/cn/search?term='+q},
      {title:query,artist:'网易云音乐搜索',url:'https://music.163.com/#/search/m/?s='+q+'&type=1'},
      {title:query,artist:'酷狗音乐搜索',url:'https://www.kugou.com/yy/html/search.html#searchType=song&searchKeyWord='+q},
    ],fallback:true});
  }
}
