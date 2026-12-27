export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api/, '');
  const method = request.method;

  const json = (data, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
      },
    });

  if (method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type,Authorization',
      },
    });
  }

  // --- 公开接口 ---
  // 最新音乐：固定 20 首，每 7 天自动更新一次并缓存到 D1（带真实专辑封面）
  if (path === '/public/latest' && method === 'GET') {
    const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
    const now = Date.now();
    try {
      const { results: cacheRows } = await env.DB.prepare(
        "SELECT key, value FROM site_settings WHERE key IN ('latest_songs_v2_json', 'latest_songs_v2_time')"
      ).all();
      const cacheMap = Object.fromEntries(cacheRows.map((r) => [r.key, r.value]));
      const lastTime = Number(cacheMap.latest_songs_v2_time || 0);

      if (cacheMap.latest_songs_v2_json && now - lastTime < WEEK_MS) {
        const cached = JSON.parse(cacheMap.latest_songs_v2_json);
        if (Array.isArray(cached) && cached.length === 20 && cached[0]?.cover) {
          return json({ ok: true, updated_at: lastTime, songs: cached });
        }
      }
    } catch {}

    let songs = [];

    // 1. 优先拉取网易云新歌榜（带真实高清封面）
    try {
      const wyRes = await fetch('https://music.163.com/api/playlist/detail?id=3779629', {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Referer': 'https://music.163.com/',
        },
        signal: AbortSignal.timeout(5000),
      });
      if (wyRes.ok) {
        const wyData = await wyRes.json();
        const tracks = wyData?.result?.tracks || [];
        songs = tracks.slice(0, 20).map((t) => ({
          id: String(t.id),
          name: t.name || '未知歌曲',
          artist: (t.artists || []).map((a) => a.name).join(' / ') || '未知歌手',
          cover: t.album?.picUrl ? t.album.picUrl.replace(/^http:/, 'https:') + '?param=120y120' : '',
        }));
      }
    } catch {}

    // 2. 备用源：Apple Music 榜单
    if (songs.length < 20) {
      try {
        const rssRes = await fetch(
          'https://rss.applemarketingtools.com/api/v2/cn/music/most-played/25/songs.json',
          { signal: AbortSignal.timeout(5000) }
        );
        if (rssRes.ok) {
          const rssData = await rssRes.json();
          songs = (rssData?.feed?.results || []).slice(0, 20).map((item, idx) => ({
            id: item.id || `latest-${idx}`,
            name: item.name || '未知歌曲',
            artist: item.artistName || '未知歌手',
            cover: (item.artworkUrl100 || '').replace('100x100', '200x200'),
          }));
        }
      } catch {}
    }

    // 3. 兜底：若上游接口均超时，保证固定返回 20 首
    if (songs.length < 20) {
      const fallback = [
        { name: '笨拙的冬', artist: '沙一汀EL / 周翊然' },
        { name: '年上男', artist: '迪诺哥' },
        { name: '失控', artist: '井迪' },
        { name: '我不难过', artist: '李荣浩' },
        { name: '过渡期', artist: 'Top Barry / 小宇-宋念宇' },
        { name: '农民与土地', artist: '薛之谦' },
        { name: '如果呢', artist: '郑润泽' },
        { name: '海屿你', artist: '马也_Crabbit' },
        { name: '忘不掉的你', artist: 'h3R3' },
        { name: '两难', artist: '加木' },
        { name: '伞', artist: '江辰' },
        { name: '成全', artist: '江辰' },
        { name: '愿与愁', artist: '林俊杰' },
        { name: '恋人', artist: '李荣浩' },
        { name: '于是', artist: '郑润泽' },
        { name: '天外来物', artist: '薛之谦' },
        { name: '光年之外', artist: 'G.E.M.邓紫棋' },
        { name: '富士山下', artist: '陈奕迅' },
        { name: '晴天', artist: '周杰伦' },
        { name: '修炼爱情', artist: '林俊杰' },
      ];
      fallback.forEach((f, i) => {
        if (songs.length < 20 && !songs.some((s) => s.name === f.name)) {
          songs.push({ id: `fb-${i}`, name: f.name, artist: f.artist, cover: '' });
        }
      });
    }

    songs = songs.slice(0, 20);
    // 只有成功拉取到真实封面时才写入 7 天缓存
    if (songs[0]?.cover) {
      await env.DB.batch([
        env.DB.prepare("INSERT OR REPLACE INTO site_settings (key, value) VALUES ('latest_songs_v2_json', ?)").bind(JSON.stringify(songs)),
        env.DB.prepare("INSERT OR REPLACE INTO site_settings (key, value) VALUES ('latest_songs_v2_time', ?)").bind(String(now)),
      ]);
    }

    return json({ ok: true, updated_at: now, songs });
  }

  if (path === '/public/config' && method === 'GET') {
    const { results: settingsRows } = await env.DB.prepare('SELECT key, value FROM site_settings').all();
    const settings = Object.fromEntries(settingsRows.map((r) => [r.key, r.value]));
    const { results: links } = await env.DB.prepare('SELECT * FROM friend_links ORDER BY sort_order ASC, id ASC').all();
    const { results: tracks } = await env.DB.prepare('SELECT * FROM custom_tracks ORDER BY id DESC').all();
    return json({ settings, links, tracks });
  }

  if (path.startsWith('/public/audio/') && method === 'GET') {
    const key = decodeURIComponent(path.replace('/public/audio/', ''));
    const object = await env.MUSIC_BUCKET.get(key);
    if (!object) return new Response('Not Found', { status: 404 });
    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set('etag', object.httpEtag);
    return new Response(object.body, { headers });
  }

  // 用户注册（强制校验卡密）
  if (path === '/auth/register' && method === 'POST') {
    const { username, password, code } = await request.json();
    if (!username || !password || !code) {
      return json({ error: '账号、密码和卡密不能为空' }, 400);
    }
    const keyRow = await env.DB.prepare('SELECT * FROM card_keys WHERE code = ? AND is_used = 0').bind(code.trim()).first();
    if (!keyRow) {
      return json({ error: '卡密无效或已被使用' }, 400);
    }
    const existing = await env.DB.prepare('SELECT id FROM users WHERE username = ?').bind(username.trim()).first();
    if (existing) {
      return json({ error: '用户名已存在' }, 409);
    }

    const hash = await sha256(password);
    const expireDate = new Date(Date.now() + keyRow.days * 86400000).toISOString();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO users (username, password_hash, is_vip, vip_expire_at) VALUES (?, ?, 1, ?)').bind(username.trim(), hash, expireDate),
      env.DB.prepare('UPDATE card_keys SET is_used = 1, used_by = ?, used_at = CURRENT_TIMESTAMP WHERE code = ?').bind(username.trim(), code.trim()),
    ]);
    return json({ ok: true, user: { username: username.trim(), is_vip: 1, vip_expire_at: expireDate } });
  }

  // 用户登录
  if (path === '/auth/login' && method === 'POST') {
    const { username, password } = await request.json();
    const hash = await sha256(password);
    const user = await env.DB.prepare('SELECT * FROM users WHERE username = ? AND password_hash = ?').bind(username.trim(), hash).first();
    if (!user) return json({ error: '账号或密码错误' }, 401);
    if (user.is_banned) return json({ error: '该账号已被封禁' }, 403);
    const isExpired = !user.is_vip || !user.vip_expire_at || new Date(user.vip_expire_at).getTime() < Date.now();
    return json({
      ok: true,
      expired: isExpired,
      user: { id: user.id, username: user.username, is_vip: user.is_vip, vip_expire_at: user.vip_expire_at },
    });
  }

  // 卡密续费（未到期则在原到期时间上累加天数）
  if (path === '/user/redeem' && method === 'POST') {
    const { username, code } = await request.json();
    if (!username || !code) return json({ error: '账号和卡密不能为空' }, 400);
    const user = await env.DB.prepare('SELECT * FROM users WHERE username = ?').bind(username.trim()).first();
    if (!user) return json({ error: '账号不存在' }, 404);
    if (user.is_banned) return json({ error: '该账号已被封禁，无法续费' }, 403);

    const keyRow = await env.DB.prepare('SELECT * FROM card_keys WHERE code = ? AND is_used = 0').bind(code.trim()).first();
    if (!keyRow) return json({ error: '卡密无效或已被使用' }, 400);

    const now = Date.now();
    const currentExpire = user.vip_expire_at ? new Date(user.vip_expire_at).getTime() : 0;
    const baseTime = currentExpire > now ? currentExpire : now;
    const expireDate = new Date(baseTime + keyRow.days * 86400000).toISOString();

    await env.DB.batch([
      env.DB.prepare('UPDATE card_keys SET is_used = 1, used_by = ?, used_at = CURRENT_TIMESTAMP WHERE code = ?').bind(username.trim(), code.trim()),
      env.DB.prepare('UPDATE users SET is_vip = 1, vip_expire_at = ? WHERE username = ?').bind(expireDate, username.trim()),
    ]);
    return json({ ok: true, vip_expire_at: expireDate, days: keyRow.days });
  }

  // --- 管理员鉴权 ---
  if (path.startsWith('/admin/')) {
    const auth = request.headers.get('Authorization') || '';
    if (!env.ADMIN_SECRET || auth !== `Bearer ${env.ADMIN_SECRET}`) {
      return json({ error: '管理员密码错误或未配置' }, 401);
    }
  }

  // 后台总览数据
  if (path === '/admin/overview' && method === 'GET') {
    const { results: settingsRows } = await env.DB.prepare('SELECT key, value FROM site_settings').all();
    const { results: links } = await env.DB.prepare('SELECT * FROM friend_links ORDER BY sort_order ASC, id ASC').all();
    const { results: users } = await env.DB.prepare('SELECT id, username, is_vip, vip_expire_at, is_banned, created_at FROM users ORDER BY id DESC LIMIT 100').all();
    const { results: keys } = await env.DB.prepare('SELECT * FROM card_keys ORDER BY created_at DESC LIMIT 100').all();
    const { results: tracks } = await env.DB.prepare('SELECT * FROM custom_tracks ORDER BY id DESC').all();
    return json({ settings: Object.fromEntries(settingsRows.map((r) => [r.key, r.value])), links, users, keys, tracks });
  }

  // 保存站点设置
  if (path === '/admin/settings' && method === 'POST') {
    const body = await request.json();
    const stmts = Object.entries(body).map(([k, v]) =>
      env.DB.prepare('INSERT OR REPLACE INTO site_settings (key, value) VALUES (?, ?)').bind(k, String(v))
    );
    await env.DB.batch(stmts);
    return json({ ok: true });
  }

  // 新增友链
  if (path === '/admin/links' && method === 'POST') {
    const { name, url: linkUrl, sort_order = 0 } = await request.json();
    await env.DB.prepare('INSERT INTO friend_links (name, url, sort_order) VALUES (?, ?, ?)').bind(name, linkUrl, Number(sort_order)).run();
    return json({ ok: true });
  }

  // 删除友链
  if (path.startsWith('/admin/links/') && method === 'DELETE') {
    const id = path.split('/').pop();
    await env.DB.prepare('DELETE FROM friend_links WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }

  // 批量生成卡密
  if (path === '/admin/keys/batch' && method === 'POST') {
    const { count = 10, days = 30 } = await request.json();
    const codes = [];
    const stmts = [];
    for (let i = 0; i < Math.min(Number(count), 100); i++) {
      const code = 'CM-' + crypto.randomUUID().slice(0, 13).toUpperCase();
      codes.push(code);
      stmts.push(env.DB.prepare('INSERT INTO card_keys (code, days) VALUES (?, ?)').bind(code, Number(days)));
    }
    await env.DB.batch(stmts);
    return json({ ok: true, codes });
  }

  // 批量删除选中卡密
  if (path === '/admin/keys/delete' && method === 'POST') {
    const { codes } = await request.json();
    if (!Array.isArray(codes) || codes.length === 0) {
      return json({ error: '请先选择要删除的卡密' }, 400);
    }
    const stmts = codes.map((c) => env.DB.prepare('DELETE FROM card_keys WHERE code = ?').bind(String(c)));
    await env.DB.batch(stmts);
    return json({ ok: true, deleted: codes.length });
  }

  // 全部删除卡密
  if (path === '/admin/keys/delete-all' && method === 'POST') {
    await env.DB.prepare('DELETE FROM card_keys').run();
    return json({ ok: true });
  }

  // 封禁 / 解封用户（保留记录，无法登录也无法重新注册）
  if (path === '/admin/users/ban' && method === 'POST') {
    const { id, is_banned } = await request.json();
    await env.DB.prepare('UPDATE users SET is_banned = ? WHERE id = ?').bind(is_banned ? 1 : 0, id).run();
    return json({ ok: true });
  }

  // 删除用户（彻底移除记录，该账号名可重新注册）
  if (path === '/admin/users/delete' && method === 'POST') {
    const { id } = await request.json();
    if (!id) return json({ error: '缺少用户 ID' }, 400);
    await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(id).run();
    return json({ ok: true });
  }

  // 上传音频到 R2
  if (path === '/admin/tracks/upload' && method === 'POST') {
    const form = await request.formData();
    const file = form.get('file');
    const title = form.get('title') || file.name;
    const artist = form.get('artist') || '未知歌手';
    const playlist_tag = form.get('playlist_tag') || '推荐';
    if (!file) return json({ error: '请选择音频文件' }, 400);

    const r2Key = `tracks/${Date.now()}-${file.name}`;
    await env.MUSIC_BUCKET.put(r2Key, file.stream(), {
      httpMetadata: { contentType: file.type || 'audio/mpeg' },
    });
    await env.DB.prepare('INSERT INTO custom_tracks (title, artist, r2_key, playlist_tag) VALUES (?, ?, ?, ?)')
      .bind(title, artist, r2Key, playlist_tag)
      .run();
    return json({ ok: true, r2Key });
  }

  // 删除自有歌曲
  if (path.startsWith('/admin/tracks/') && method === 'DELETE') {
    const id = path.split('/').pop();
    const row = await env.DB.prepare('SELECT r2_key FROM custom_tracks WHERE id = ?').bind(id).first();
    if (row) {
      await env.MUSIC_BUCKET.delete(row.r2_key);
      await env.DB.prepare('DELETE FROM custom_tracks WHERE id = ?').bind(id).run();
    }
    return json({ ok: true });
  }

  return json({ error: 'Not Found' }, 404);
}

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
