-- 1. 站点与音乐源配置
CREATE TABLE IF NOT EXISTS site_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

INSERT OR IGNORE INTO site_settings (key, value) VALUES
  ('site_name', 'Cloud Music'),
  ('logo_url', '/favicon.svg'),
  ('notice', '欢迎使用在线音乐播放器'),
  ('api_base_url', '');

-- 2. 底部友情链接
CREATE TABLE IF NOT EXISTS friend_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  url TEXT NOT NULL,
  sort_order INTEGER DEFAULT 0
);

-- 3. 用户表（含 VIP 与封禁状态）
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  is_vip INTEGER DEFAULT 0,
  vip_expire_at TEXT,
  is_banned INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 4. 卡密表（支持批量生成）
CREATE TABLE IF NOT EXISTS card_keys (
  code TEXT PRIMARY KEY,
  days INTEGER NOT NULL,
  is_used INTEGER DEFAULT 0,
  used_by TEXT,
  used_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 5. 自有曲库（R2 存储）
CREATE TABLE IF NOT EXISTS custom_tracks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  artist TEXT NOT NULL,
  cover_url TEXT DEFAULT '',
  r2_key TEXT NOT NULL,
  playlist_tag TEXT DEFAULT '推荐',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
