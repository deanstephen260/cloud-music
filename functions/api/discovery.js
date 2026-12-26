const json = (data, status = 200) => Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});

export async function onRequestGet({request,env}) {
  const method = request.method;
  const path = '/public/' + (new URL(request.url).searchParams.has('banner') ? 'banner/' + new URL(request.url).searchParams.get('banner') : 'recommendations');
  try {
  if (path === '/public/recommendations' && method === 'GET') {
    const row = await env.DB.prepare("SELECT value FROM site_settings WHERE key='recommendations'").first();
    return json(row ? JSON.parse(row.value) : { banners: [], playlists: [] });
  }

  if (/^\/public\/banner\/[a-f0-9-]{36}$/.test(path) && method === 'GET') {
    const image = await env.MUSIC_BUCKET.get('banners/' + path.split('/').pop());
    if (!image) return new Response(null, { status: 404 });
    return new Response(image.body, { headers: {
      'Content-Type': image.httpMetadata.contentType,
      'Cache-Control': 'public,max-age=86400',
      'X-Content-Type-Options': 'nosniff'
    }});
  }


    return json({error:'入口无效'},404);
  } catch {
    return json({error:'推荐暂不可用'},503);
  }
}

export async function onRequestPost({request,env}) {
  const method = request.method;
  if (!env.ADMIN_SECRET || request.headers.get('Authorization') !== 'Bearer ' + env.ADMIN_SECRET) {
    return json({error:'管理员密码错误或未配置'},401);
  }
  const length = Number(request.headers.get('Content-Length'));
  if (!length || length > 5_020_000) return json({error:'提交内容太大或为空'},413);
  const path = new URL(request.url).searchParams.has('banner') ? '/admin/banner' : '/admin/recommendations';
  if (path === '/admin/recommendations' && length > 64_000) return json({error:'推荐设置过长'},413);
  try {
  if (path === '/admin/banner' && method === 'POST') {
    const data = await request.formData();
    const image = data.get('image');
    const signatures = { 'image/jpeg': [255,216,255], 'image/png': [137,80,78,71], 'image/webp': [82,73,70,70] };
    if (!(image instanceof File) || image.size > 5_000_000 || !signatures[image.type]) {
      return json({error:'请上传 5 MB 以内的 JPG、PNG 或 WebP'}, 400);
    }
    const bytes = new Uint8Array(await image.slice(0,12).arrayBuffer());
    if (!signatures[image.type].every((byte,index) => bytes[index] === byte) ||
        (image.type === 'image/webp' && String.fromCharCode(...bytes.slice(8)) !== 'WEBP')) {
      return json({error:'图片格式不正确'}, 400);
    }
    const id = crypto.randomUUID();
    await env.MUSIC_BUCKET.put('banners/' + id, image.stream(), {httpMetadata:{contentType:image.type}});
    return json({image:'/api/discovery?banner=' + id});
  }

  if (path === '/admin/recommendations' && method === 'POST') {
    const data = await request.json();
    function link(value) {
      if (!value) return '';
      try {
        const url = new URL(value);
        return url.protocol === 'https:' ? url.href : '';
      } catch { return ''; }
    }
    if (!Array.isArray(data.banners) || !Array.isArray(data.playlists) || data.banners.length > 12 || data.playlists.length > 30) {
      return json({error:'轮播最多 12 张，推荐歌单最多 30 条'}, 400);
    }
    const banners = data.banners.map(row => ({
      title:String(row?.title || '').slice(0,80),
      image:/^\/api\/discovery\?banner=[a-f0-9-]{36}$/.test(row?.image) ? row.image : link(row?.image),
      url:link(row?.url)
    })).filter(row => row.title && row.image);
    const playlists = data.playlists.map(row => ({
      title:String(row?.title || '').slice(0,80),
      image:/^\/api\/discovery\?banner=[a-f0-9-]{36}$/.test(row?.image) ? row.image : link(row?.image),
      url:link(row?.url)
    })).filter(row => row.title && row.url);
    if (banners.length !== data.banners.length || playlists.length !== data.playlists.length) {
      return json({error:'请检查标题、图片和 HTTPS 歌单地址'},400);
    }
    await env.DB.prepare("INSERT INTO site_settings(key,value) VALUES('recommendations',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value")
      .bind(JSON.stringify({banners,playlists})).run();
    return json({ok:true});
  }


    return json({error:'入口无效'},404);
  } catch {
    return json({error:'保存失败，请检查图片或设置格式'},400);
  }
}
