import { useEffect, useRef, useState } from "react";
import Amplitude from "amplitudejs";
import type { Song } from "amplitudejs";
import { Player } from "@/components/Player";
import { MusicList } from "@/components/MusicList";
import { Category } from "@/components/Category";
import { SearchMusic } from "@/components/Search";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { toast } from "@/utils/toast";
import { MusicLogo } from "@/components/Logo";
import { useShallow } from "zustand/react/shallow";
import "./style.less";

const amp = Amplitude as any;

const HOT_CARDS = [
  { title: "飙升榜", sub: "全网热度飙升", keyword: "飙升榜", bg: "linear-gradient(135deg, #c084fc 0%, #9333ea 55%, #ec4899 100%)" },
  { title: "热歌榜", sub: "每日最热金曲", keyword: "热歌榜", bg: "linear-gradient(135deg, #fb7185 0%, #f43f5e 55%, #fb923c 100%)" },
  { title: "新歌榜", sub: "最新发行首发", keyword: "新歌榜", bg: "linear-gradient(135deg, #22d3ee 0%, #0ea5e9 55%, #3b82f6 100%)" },
  { title: "原创榜", sub: "独立原创好歌", keyword: "原创", bg: "linear-gradient(135deg, #fbbf24 0%, #f97316 60%, #ef4444 100%)" },
  { title: "流行精选", sub: "华语欧美流行", keyword: "流行", bg: "linear-gradient(135deg, #f472b6 0%, #8b5cf6 55%, #06b6d4 100%)" },
  { title: "治愈民谣", sub: "安静吉他故事", keyword: "民谣", bg: "linear-gradient(135deg, #34d399 0%, #10b981 55%, #0f766e 100%)" },
];

function getAudioEl(): HTMLAudioElement | null {
  try {
    const a = amp?.getAudio?.();
    if (a) return a as HTMLAudioElement;
  } catch {}
  return document.querySelector("audio");
}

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
  const [lyricBgOn, setLyricBgOn] = useState(false);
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
  const [localPlaying, setLocalPlaying] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [activeLyricText, setActiveLyricText] = useState("云律Music · 沉浸式音乐体验");
  const [allLyrics, setAllLyrics] = useState<string[]>([]);
  const [activeSongInfo, setActiveSongInfo] = useState<{ name: string; artist: string; cover: string }>({
    name: "云律Music",
    artist: "点击列表歌曲开始播放",
    cover: "",
  });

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

  const playingNow = isPlaying || localPlaying;

  // 1. 精准将右侧面板的“播放列表/历史播放/收藏的音乐”改为顶部横排 + 下方全宽歌单
  useEffect(() => {
    const fixRightLayout = () => {
      const host = document.querySelector(".yl-player-host");
      if (!host) return;
      const allEls = Array.from(host.querySelectorAll("div, button, li, span"));
      const historyTab = allEls.find((el) => el.textContent?.trim() === "历史播放");
      if (!historyTab) return;

      const tabItem = historyTab.closest("button") || historyTab.parentElement || historyTab;
      const tabBar = tabItem.parentElement;
      const splitWrap = tabBar?.parentElement;
      if (!tabBar || !splitWrap || !host.contains(splitWrap)) return;

      splitWrap.style.display = "flex";
      splitWrap.style.flexDirection = "column";
      splitWrap.style.width = "100%";
      splitWrap.style.height = "100%";
      splitWrap.style.gap = "10px";
      splitWrap.style.overflow = "hidden";

      tabBar.style.display = "flex";
      tabBar.style.flexDirection = "row";
      tabBar.style.alignItems = "center";
      tabBar.style.justifyContent = "space-between";
      tabBar.style.width = "100%";
      tabBar.style.height = "auto";
      tabBar.style.minHeight = "0";
      tabBar.style.padding = "0 0 10px 0";
      tabBar.style.margin = "0";
      tabBar.style.borderRight = "none";
      tabBar.style.borderBottom = "1px solid rgba(148, 163, 184, 0.16)";
      tabBar.style.gap = "6px";
      tabBar.style.flexShrink = "0";

      Array.from(tabBar.children).forEach((child) => {
        const el = child as HTMLElement;
        el.style.flex = "1";
        el.style.display = "flex";
        el.style.alignItems = "center";
        el.style.justifyContent = "center";
        el.style.whiteSpace = "nowrap";
        el.style.fontSize = "13px";
        el.style.padding = "7px 4px";
        el.style.borderRadius = "8px";
      });

      const listArea = tabBar.nextElementSibling as HTMLElement | null;
      if (listArea) {
        listArea.style.flex = "1";
        listArea.style.width = "100%";
        listArea.style.minHeight = "0";
        listArea.style.overflowY = "auto";
        listArea.style.paddingLeft = "0";
      }
    };

    fixRightLayout();
    const layoutTimer = window.setInterval(fixRightLayout, 800);
    return () => window.clearInterval(layoutTimer);
  }, []);

  // 2. 同步 Amplitude 播放进度、状态、封面与歌词
  useEffect(() => {
    const timer = window.setInterval(() => {
      const audio = getAudioEl();
      if (audio) {
        setCurrentTime(audio.currentTime || 0);
        setDuration(audio.duration || 0);
        setLocalPlaying(!audio.paused && !audio.ended);
      }

      const activeMeta = amp?.getActiveSongMetadata?.();
      const storeAny = usePlayerStore.getState() as Record<string, any>;
      const song =
        (activeMeta && activeMeta.name ? activeMeta : null) ||
        storeAny.currentSong ||
        storeAny.activeSong ||
        (storeAny.songs && storeAny.songs[storeAny.currentIndex]);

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
    }, 400);
    return () => window.clearInterval(timer);
  }, []);

  // 悬浮歌词拖拽逻辑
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

  // 底部播放/暂停按钮（直接联动 Amplitude 引擎）
  const triggerPlayPause = () => {
    const nativeBtn = document.querySelector(".yl-player-host .amplitude-play-pause") as HTMLElement | null;
    if (nativeBtn) {
      nativeBtn.click();
      return;
    }
    const audio = getAudioEl();
    if (audio) {
      if (audio.paused) {
        try {
          amp?.play?.();
        } catch {}
        audio.play().catch(() => {});
        setLocalPlaying(true);
      } else {
        try {
          amp?.pause?.();
        } catch {}
        audio.pause();
        setLocalPlaying(false);
      }
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    const audio = getAudioEl();
    if (audio && !isNaN(val)) {
      audio.currentTime = val;
      setCurrentTime(val);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setVolume(val);
    setMuted(val === 0);
    try {
      amp?.setVolume?.(Math.round(val * 100));
    } catch {}
    const audio = getAudioEl();
    if (audio) {
      audio.volume = val;
      audio.muted = val === 0;
    }
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    try {
      amp?.setVolume?.(nextMuted ? 0 : Math.round(volume * 100));
    } catch {}
    const audio = getAudioEl();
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
            <MusicLogo size={30} fillColor="#8ce0c3" playing={playingNow} backgroundColor="transparent" />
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

            <section className={`yl-category-wrap ${activeNav === "category" ? "expanded" : ""}`}>
              <Category
                onSelectCategory={setCategoryName}
                onSearchComplete={handleSearchComplete}
                onSearchStart={handleSearchStart}
              />
            </section>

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
          <div className="
