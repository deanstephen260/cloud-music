import { useEffect, useRef, useState } from "react";
import { Player } from "@/components/Player";
import { MusicList } from "@/components/MusicList";
import { Category } from "@/components/Category";
import { SearchMusic } from "@/components/Search";
import { usePlayerStore } from "@/stores/usePlayerStore";
import type { Song } from "amplitudejs";
import { toast } from "@/utils/toast";
import { MusicLogo } from "@/components/Logo";
import { useShallow } from "zustand/react/shallow";
import "./style.less";

const HOT_CARDS = [
  { title: "飙升榜", sub: "全网热度飙升", keyword: "飙升榜", bg: "linear-gradient(135deg, #c084fc 0%, #9333ea 55%, #ec4899 100%)" },
  { title: "热歌榜", sub: "每日最热金曲", keyword: "热歌榜", bg: "linear-gradient(135deg, #fb7185 0%, #f43f5e 55%, #fb923c 100%)" },
  { title: "新歌榜", sub: "最新发行首发", keyword: "新歌榜", bg: "linear-gradient(135deg, #22d3ee 0%, #0ea5e9 55%, #3b82f6 100%)" },
  { title: "原创榜", sub: "独立原创好歌", keyword: "原创", bg: "linear-gradient(135deg, #fbbf24 0%, #f97316 60%, #ef4444 100%)" },
  { title: "流行精选", sub: "华语欧美流行", keyword: "流行", bg: "linear-gradient(135deg, #f472b6 0%, #8b5cf6 55%, #06b6d4 100%)" },
  { title: "治愈民谣", sub: "安静吉他故事", keyword: "民谣", bg: "linear-gradient(135deg, #34d399 0%, #10b981 55%, #0f766e 100%)" },
];

export function Home() {
  const [categoryName, setCategoryName] = useState<string>("");
  const [musicList, setMusicList] = useState<Song[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeNav, setActiveNav] = useState<"discover" | "category">("discover");

  // 全屏黑胶页 & 透明悬浮歌词状态
  const [showVinyl, setShowVinyl] = useState(false);
  const [showFloatLyric, setShowFloatLyric] = useState(false);
  const [lyricLocked, setLyricLocked] = useState(false);
  const [lyricFontSize, setLyricFontSize] = useState(28);
  const [lyricBgOn, setLyricBgOn] = useState(false); // 默认全透明
  const [lyricOffset, setLyricOffset] = useState(0);
  const [lyricPos, setLyricPos] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ dragging: boolean; startX: number; startY: number; origX: number; origY: number }>({
    dragging: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  // 底部播放条与音量状态
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [activeLyricText, setActiveLyricText] = useState("云律Music · 沉浸式音乐体验");
  const [allLyrics, setAllLyrics] = useState<string[]>([]);
  const [activeSongInfo, setActiveSongInfo] = useState<{ name: string; artist: string; cover: string }>({
    name: "云律Music",
    artist: "点击列表歌曲开始播放",
    cover: "",
  });

  // 读取当前登录账号
  const [username] = useState<string>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("cm_user_auth") || "{}");
      return saved.username || "未登录";
    } catch {
      return "未登录";
    }
  });

  const { addSongs, playSong, isPlaying } = usePlayerStore(
    useShallow((state) => ({
      addSongs: state.addSongs,
      playSong: state.playSong,
      isPlaying: state.isPlaying,
    }))
  );

  // 同步进度、封面、歌词
  useEffect(() => {
    const timer = window.setInterval(() => {
      const audio = document.querySelector("audio");
      if (audio) {
        setCurrentTime(audio.currentTime || 0);
        setDuration(audio.duration || 0);
      }

      const storeAny = usePlayerStore.getState() as Record<string, any>;
      const song = storeAny.currentSong || storeAny.activeSong || (storeAny.songs && storeAny.songs[storeAny.currentIndex]);
      if (song && (song.name || song.title)) {
        setActiveSongInfo({
          name: song.name || song.title || "未知歌曲",
          artist: song.artist || song.singer || "未知歌手",
          cover: song.cover_art_url || song.cover || song.pic || "",
        });
      }

      const playerEl = document.querySelector(".yl-right-player");
      if (playerEl) {
        const activeLine =
          playerEl.querySelector("[class*='active'][class*='lyric'], [class*='lyric'] .active, .lrc-active, .active-lyric") ||
          playerEl.querySelector("[class*='lyric'] p[style*='color'], [class*='lyric'] div[style*='scale']");
        if (activeLine && activeLine.textContent?.trim()) {
          setActiveLyricText(activeLine.textContent.trim());
        }
        const lines = Array.from(playerEl.querySelectorAll("[class*='lyric'] p, [class*='lyric'] li, [class*='lrc'] p"))
          .map((el) => el.textContent?.trim() || "")
          .filter(Boolean);
        if (lines.length > 0) {
          setAllLyrics(lines);
        }
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, []);

  // 悬浮歌词拖拽逻辑（避开右下角缩放区）
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragRef.current.dragging) return;
      setLyricPos({
        x: dragRef.current.origX + (e.clientX - dragRef.current.startX),
        y: dragRef.current.origY + (e.clientY - dragRef.current.startY),
      });
    };
    const onUp = () => {
      dragRef.current.dragging = false;
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);

  const startDragLyric = (e: React.MouseEvent<HTMLDivElement>) => {
    if (lyricLocked) return;
    if ((e.target as HTMLElement).closest("button")) return;
    // 如果点在右下角 20px 内，留给浏览器原生边框缩放
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.right - e.clientX < 22 && rect.bottom - e.clientY < 22) return;
    dragRef.current = {
      dragging: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: lyricPos.x,
      origY: lyricPos.y,
    };
  };

  const onAddAllToPlaylist = (list: Song[]) => {
    const addibleSongsCount = addSongs(list);
    toast.success({ description: `${addibleSongsCount}首歌曲已添加到播放列表` });
  };

  const handleSearchComplete = (list: Song[]) => {
    setLoading(false);
    setMusicList(list);
  };

  const handlePlayMusic = (music: Song) => {
    playSong(music);
    setActiveSongInfo({
      name: (music as any).name || "正在播放",
      artist: (music as any).artist || "",
      cover: (music as any).cover_art_url || "",
    });
  };

  const handleSearchStart = () => setLoading(true);

  const triggerPlayPause = () => {
    const audio = document.querySelector("audio");
    if (audio) {
      if (audio.paused) audio.play().catch(() => {});
      else audio.pause();
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    const audio = document.querySelector("audio");
    if (audio && !isNaN(val)) {
      audio.currentTime = val;
      setCurrentTime(val);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setVolume(val);
    setMuted(val === 0);
    const audio = document.querySelector("audio");
    if (audio) {
      audio.volume = val;
      audio.muted = val === 0;
    }
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    const audio = document.querySelector("audio");
    if (audio) audio.muted = nextMuted;
  };

  const handleSwitchAccount = () => {
    localStorage.removeItem("cm_user_auth");
    location.reload();
  };

  const formatTime = (sec: number) => {
    if (!sec || isNaN(sec)) return "00:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
  };

  return (
    <div className="yl-app-shell">
      {activeSongInfo.cover && (
        <div className="yl-ambient-bg" style={{ backgroundImage: `url(${activeSongInfo.cover})` }} />
      )}

      <div className="yl-main-body">
        {/* 左侧边栏 */}
        <aside className="yl-sidebar">
          <div className="yl-brand" onClick={() => setActiveNav("discover")}>
            <MusicLogo size={30} fillColor="#8ce0c3" playing={isPlaying} backgroundColor="transparent" />
            <span>云律Music</span>
          </div>

          <nav className="yl-nav-group">
            <button
              className={`yl-nav-item ${activeNav === "discover" ? "active" : ""}`}
              onClick={() => setActiveNav("discover")}
            >
              <span>🎵</span> 发现音乐
            </button>
            <button
              className={`yl-nav-item ${activeNav === "category" ? "active" : ""}`}
              onClick={() => setActiveNav("category")}
            >
              <span>📊</span> 排行榜 & 歌手
            </button>
            <button
              className="yl-nav-item"
              onClick={() => {
                setActiveNav("discover");
                setCategoryName("热歌榜");
              }}
            >
              <span>🔥</span> 热门歌单
            </button>
            <button className="yl-nav-item" onClick={() => setShowVinyl(true)}>
              <span>💿</span> 黑胶歌词页
            </button>
            <button
              className={`yl-nav-item ${showFloatLyric ? "active" : ""}`}
              onClick={() => setShowFloatLyric((v) => !v)}
            >
              <span>💬</span> 桌面弹幕歌词
            </button>
          </nav>

          <div className="yl-account-card">
            <div className="yl-avatar">{username.slice(0, 1).toUpperCase()}</div>
            <div className="yl-account-meta">
              <div className="yl-account-name">{username}</div>
              <span className="yl-vip-tag">VIP 尊享</span>
            </div>
            <button className="yl-switch-btn" onClick={handleSwitchAccount} title="切换账号">
              切换
            </button>
          </div>
        </aside>

        {/* 中间主内容区 */}
        <main className="yl-center-stage">
          <header className="yl-topbar">
            <div className="yl-search-wrap">
              <SearchMusic
                keyword={categoryName}
                onSearchComplete={handleSearchComplete}
                onSearchStart={handleSearchStart}
              />
            </div>
          </header>

          <div className="yl-scroll-content">
            {/* 6张方正质感热门推荐卡片 */}
            <section className="yl-section">
              <h3 className="yl-section-title">热门推荐</h3>
              <div className="yl-hot-grid">
                {HOT_CARDS.map((card) => (
                  <div
                    key={card.title}
                    className="yl-hot-card"
                    style={{ background: card.bg }}
                    onClick={() => setCategoryName(card.keyword)}
                  >
                    <div className="yl-hot-card-glow" />
                    <div className="yl-hot-card-body">
                      <span className="yl-hot-card-title">{card.title}</span>
                      <span className="yl-hot-card-sub">{card.sub}</span>
                    </div>
                    <span className="yl-hot-play-dot">▶</span>
                  </div>
                ))}
              </div>
            </section>

            {/* 榜单与歌手分类 */}
            <section className={`yl-category-wrap ${activeNav === "category" ? "expanded" : ""}`}>
              <Category
                onSelectCategory={setCategoryName}
                onSearchComplete={handleSearchComplete}
                onSearchStart={handleSearchStart}
              />
            </section>

            {/* 宽屏歌曲列表 */}
            <section className="yl-list-wrap">
              <MusicList
                musicList={musicList}
                loading={loading}
                onPlayMusic={handlePlayMusic}
                onAddAllToPlaylist={onAddAllToPlaylist}
              />
            </section>
          </div>
        </main>

        {/* 右侧正在播放面板 */}
        <aside className="yl-right-player">
          <div className="yl-right-header">正在播放</div>
          <div className="yl-player-host">
            <Player />
          </div>
        </aside>
      </div>

      {/* 底部固定播放条 */}
      <footer className="yl-bottom-bar">
        <div className="yl-bar-left" onClick={() => setShowVinyl(true)} title="点击展开全屏黑胶歌词页">
          <div className="yl-bar-cover">
            {activeSongInfo.cover ? (
              <img src={activeSongInfo.cover} alt={activeSongInfo.name} />
            ) : (
              <span>🎵</span>
            )}
          </div>
          <div className="yl-bar-meta">
            <div className="yl-bar-title">{activeSongInfo.name}</div>
            <div className="yl-bar-artist">{activeSongInfo.artist}</div>
          </div>
          <span className="yl-expand-hint">⤢</span>
        </div>

        <div className="yl-bar-center">
          <div className="yl-bar-controls">
            <button className="yl-ctrl-main" onClick={triggerPlayPause}>
              {isPlaying ? "❚❚" : "▶"}
            </button>
          </div>
          <div className="yl-progress-row">
            <span className="yl-time">{formatTime(currentTime)}</span>
            <input
              type="range"
              className="yl-progress-slider"
              min={0}
              max={duration || 100}
              value={currentTime}
              onChange={handleSeek}
            />
            <span className="yl-time">{formatTime(duration)}</span>
          </div>
        </div>

        {/* 右侧：悬停弹出音量喇叭 + 词 */}
        <div className="yl-bar-right">
          <div className="yl-volume-wrap">
            <button className="yl-icon-btn" onClick={toggleMute} title="静音/取消静音">
              {muted || volume === 0 ? "🔇" : volume < 0.5 ? "🔉" : "🔊"}
            </button>
            <div className="yl-volume-popup">
              <input
                type="range"
                className="yl-volume-slider"
                min={0}
                max={1}
                step={0.02}
                value={muted ? 0 : volume}
                onChange={handleVolumeChange}
              />
              <span className="yl-volume-val">{Math.round((muted ? 0 : volume) * 100)}%</span>
            </div>
          </div>

          <button
            className={`yl-lyric-toggle ${showFloatLyric ? "active" : ""}`}
            onClick={() => setShowFloatLyric((v) => !v)}
            title="开启/关闭透明桌面歌词"
          >
            词
          </button>
        </div>
      </footer>

      {/* 全屏黑胶唱片歌词页 */}
      {showVinyl && (
        <div className="yl-vinyl-modal">
          <div
            className="yl-vinyl-bg"
            style={activeSongInfo.cover ? { backgroundImage: `url(${activeSongInfo.cover})` } : undefined}
          />
          <div className="yl-vinyl-top">
            <button className="yl-vinyl-close" onClick={() => setShowVinyl(false)}>
              ⌄ 收起播放器
            </button>
            <div className="yl-vinyl-badge">云律Music · 黑胶模式</div>
          </div>

          <div className="yl-vinyl-content">
            <div className="yl-vinyl-stage">
              <div className={`yl-tonearm ${isPlaying ? "playing" : ""}`} />
              <div className={`yl-vinyl-disc ${isPlaying ? "playing" : ""}`}>
                <div className="yl-vinyl-label">
                  {activeSongInfo.cover ? (
                    <img src={activeSongInfo.cover} alt={activeSongInfo.name} />
                  ) : (
                    <span>🎵</span>
                  )}
                </div>
              </div>
            </div>

            <div className="yl-vinyl-lyrics-col">
              <h2 className="yl-vinyl-song-title">{activeSongInfo.name}</h2>
              <p className="yl-vinyl-song-artist">歌手：{activeSongInfo.artist || "未知歌手"} · 来源：云律音乐精选</p>
              <div className="yl-vinyl-lyrics-box">
                <div className="yl-vinyl-current-line">{activeLyricText}</div>
                {allLyrics.length > 0 ? (
                  allLyrics.slice(0, 12).map((line, idx) => (
                    <p key={idx} className={line === activeLyricText ? "active" : ""}>
                      {line}
                    </p>
                  ))
                ) : (
                  <p className="yl-lyric-placeholder">正在同步歌词中...</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 全透明可缩放悬浮桌面歌词 */}
      {showFloatLyric && (
        <div
          className={`yl-float-lyric ${lyricLocked ? "locked" : ""} ${lyricBgOn ? "with-bg" : ""}`}
          style={{
            transform: `translate(calc(-50% + ${lyricPos.x}px), ${lyricPos.y}px)`,
          }}
          onMouseDown={startDragLyric}
        >
          <div className="yl-float-toolbar">
            <button onClick={() => setLyricOffset((v) => +(v - 0.5).toFixed(1))}>-0.5s</button>
            <button onClick={() => setLyricOffset((v) => +(v + 0.5).toFixed(1))}>+0.5s</button>
            <span className="yl-float-meta">{lyricOffset > 0 ? `+${lyricOffset}` : lyricOffset}s</span>
            <button onClick={() => setLyricFontSize((s) => Math.max(16, s - 2))}>A-</button>
            <button onClick={() => setLyricFontSize((s) => Math.min(52, s + 2))}>A+</button>
            <button onClick={() => setLyricBgOn((b) => !b)}>{lyricBgOn ? "全透明" : "加底色"}</button>
            <button onClick={() => setLyricLocked((l) => !l)}>{lyricLocked ? "🔒 解锁" : "🔓 锁定"}</button>
            <button onClick={() => setShowFloatLyric(false)}>✕</button>
          </div>
          <div className="yl-float-text" style={{ fontSize: `${lyricFontSize}px` }}>
            {activeLyricText}
          </div>
        </div>
      )}
    </div>
  );
}
