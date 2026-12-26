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

  const [showVinyl, setShowVinyl] = useState(false);
  const [showFloatLyric, setShowFloatLyric] = useState(false);
  const [lyricLocked, setLyricLocked] = useState(false);
  const [lyricFontSize, setLyricFontSize] = useState(28);
  const [lyricBgOn, setLyricBgOn] = useState(false);
  const [lyricOffset, setLyricOffset] = useState(0);
  const [lyricPos, setLyricPos] = useState({ x: 0, y: 0 });
  const dragRef = useRef({ dragging: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const [showRenewModal, setShowRenewModal] = useState(false);
  const [renewCode, setRenewCode] = useState("");
  const [renewLoading, setRenewLoading] = useState(false);
  const [renewError, setRenewError] = useState("");
  const [vipExpireAt, setVipExpireAt] = useState<string>(() => {
    try {
      return JSON.parse(localStorage.getItem("cm_user_auth") || "{}").vip_expire_at || "";
    } catch {
      return "";
    }
  });

  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [localPlaying, setLocalPlaying] = useState(false);
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [activeLyricText, setActiveLyricText] = useState("云律Music · 沉浸式音乐体验");
  const [allLyrics, setAllLyrics] = useState<string[]>([]);
  const [activeSongInfo, setActiveSongInfo] = useState({
    name: "云律Music",
    artist: "点击列表歌曲开始播放",
    cover: "",
  });

  const [username] = useState<string>(() => {
    try {
      return JSON.parse(localStorage.getItem("cm_user_auth") || "{}").username || "未登录";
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

      Object.assign(splitWrap.style, {
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        gap: "10px",
        overflow: "hidden",
      });
      Object.assign(tabBar.style, {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        width: "100%",
        height: "auto",
        minHeight: "0",
        padding: "0 0 10px 0",
        margin: "0",
        borderRight: "none",
        borderBottom: "1px solid rgba(148, 163, 184, 0.16)",
        gap: "6px",
        flexShrink: "0",
      });
      Array.from(tabBar.children).forEach((child) => {
        Object.assign((child as HTMLElement).style, {
          flex: "1",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          whiteSpace: "nowrap",
          fontSize: "13px",
          padding: "7px 4px",
          borderRadius: "8px",
        });
      });
      const listArea = tabBar.nextElementSibling as HTMLElement | null;
      if (listArea) {
        Object.assign(listArea.style, {
          flex: "1",
          width: "100%",
          minHeight: "0",
          overflowY: "auto",
          paddingLeft: "0",
        });
      }
    };
    fixRightLayout();
    const layoutTimer = window.setInterval(fixRightLayout, 800);
    return () => window.clearInterval(layoutTimer);
  }, []);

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
        if (lines.length > 0) setAllLyrics(lines);
      }
    }, 400);
    return () => window.clearInterval(timer);
  }, []);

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
    if (lyricLocked || (e.target as HTMLElement).closest("button")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.right - e.clientX < 22 && rect.bottom - e.clientY < 22) return;
    dragRef.current = { dragging: true, startX: e.clientX, startY: e.clientY, origX: lyricPos.x, origY: lyricPos.y };
  };

  const handleSubmitRenew = async () => {
    const code = renewCode.trim();
    if (!code) return setRenewError("请输入续费卡密");
    if (!username || username === "未登录") return setRenewError("请先登录账号后再续费");
    setRenewError("");
    setRenewLoading(true);
    try {
      const saved = JSON.parse(localStorage.getItem("cm_user_auth") || "{}");
      const useUnifiedAuth = Boolean(saved.password);
      const res = await fetch(useUnifiedAuth ? "/api/auth" : "/api/user/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          useUnifiedAuth
            ? { action: "redeem", username: saved.username, password: saved.password, code }
            : { username, code }
        ),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !data.ok) {
        throw new Error((data && data.error) || "续费失败，请检查卡密是否正确");
      }
      const nextExpire = data.vip_expire_at || "";
      localStorage.setItem("cm_user_auth", JSON.stringify({ ...saved, username, is_vip: true, vip_expire_at: nextExpire }));
      setVipExpireAt(nextExpire);
      setRenewCode("");
      setShowRenewModal(false);
      toast.success({ description: "卡密续费成功！会员时长已叠加" });
    } catch (e: any) {
      setRenewError(e?.message || "续费失败，请重试");
    } finally {
      setRenewLoading(false);
    }
  };

  const onAddAllToPlaylist = (list: Song[]) => {
    toast.success({ description: `${addSongs(list)}首歌曲已添加到播放列表` });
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

  const triggerPlayPause = () => {
    const nativeBtn = document.querySelector(".yl-player-host .amplitude-play-pause") as HTMLElement | null;
    if (nativeBtn) return nativeBtn.click();
    const audio = getAudioEl();
    if (!audio) return;
    if (audio.paused) {
      try { amp?.play?.(); } catch {}
      audio.play().catch(() => {});
      setLocalPlaying(true);
    } else {
      try { amp?.pause?.(); } catch {}
      audio.pause();
      setLocalPlaying(false);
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
    try { amp?.setVolume?.(Math.round(val * 100)); } catch {}
    const audio = getAudioEl();
    if (audio) {
      audio.volume = val;
      audio.muted = val === 0;
    }
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    try { amp?.setVolume?.(nextMuted ? 0 : Math.round(volume * 100)); } catch {}
    const audio = getAudioEl();
    if (audio) audio.muted = nextMuted;
  };

  const formatTime = (sec: number) => {
    if (!sec || isNaN(sec)) return "00:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
  };

  const formatExpireDate = (iso: string) => {
    if (!iso) return "VIP 生效中";
    const d = new Date(iso);
    return isNaN(d.getTime()) ? iso : d.toLocaleDateString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" });
  };

  return (
    <div className="yl-app-shell">
      {activeSongInfo.cover && (
        <div className="yl-ambient-bg" style={{ backgroundImage: `url(${activeSongInfo.cover})` }} />
      )}

      <div className="yl-main-body">
        <aside className="yl-sidebar">
          <div className="yl-brand" onClick={() => setActiveNav("discover")}>
            <MusicLogo size={30} fillColor="#8ce0c3" playing={playingNow} backgroundColor="transparent" />
            <span>云律Music</span>
          </div>

          <nav className="yl-nav-group">
            <button className={`yl-nav-item ${activeNav === "discover" ? "active" : ""}`} onClick={() => setActiveNav("discover")}>
              <span>🎵</span> 发现音乐
            </button>
            <button className={`yl-nav-item ${activeNav === "category" ? "active" : ""}`} onClick={() => setActiveNav("category")}>
              <span>📊</span> 排行榜 & 歌手
            </button>
            <button className="yl-nav-item" onClick={() => { setActiveNav("discover"); setCategoryName("热歌榜"); }}>
              <span>🔥</span> 热门歌单
            </button>
            <button className="yl-nav-item" onClick={() => setShowVinyl(true)}>
              <span>💿</span> 黑胶歌词页
            </button>
            <button className={`yl-nav-item ${showFloatLyric ? "active" : ""}`} onClick={() => setShowFloatLyric((v) => !v)}>
              <span>💬</span> 桌面弹幕歌词
            </button>
            <button className={`yl-nav-item ${showRenewModal ? "active" : ""}`} onClick={() => { setRenewError(""); setShowRenewModal(true); }}>
              <span>🔑</span> 卡密续费
            </button>
          </nav>

          <div className="yl-account-card">
            <div className="yl-avatar">{username.slice(0, 1).toUpperCase()}</div>
            <div className="yl-account-meta">
              <div className="yl-account-name">{username}</div>
              <span className="yl-vip-tag">VIP 尊享</span>
            </div>
            <button className="yl-switch-btn" onClick={() => { localStorage.removeItem("cm_user_auth"); location.reload(); }} title="切换账号">
              切换
            </button>
          </div>
        </aside>

        <main className="yl-center-stage">
          <header className="yl-topbar">
            <div className="yl-search-wrap">
              <SearchMusic keyword={categoryName} onSearchComplete={handleSearchComplete} onSearchStart={() => setLoading(true)} />
            </div>
          </header>

          <div className="yl-scroll-content">
            <section className="yl-section">
              <h3 className="yl-section-title">热门推荐</h3>
              <div className="yl-hot-grid">
                {HOT_CARDS.map((card) => (
                  <div key={card.title} className="yl-hot-card" style={{ background: card.bg }} onClick={() => setCategoryName(card.keyword)}>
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
              <Category onSelectCategory={setCategoryName} onSearchComplete={handleSearchComplete} onSearchStart={() => setLoading(true)} />
            </section>

            <section className="yl-list-wrap">
              <MusicList musicList={musicList} loading={loading} onPlayMusic={handlePlayMusic} onAddAllToPlaylist={onAddAllToPlaylist} />
            </section>
          </div>
        </main>

        <aside className="yl-right-player">
          <div className="yl-right-header">正在播放</div>
          <div className="yl-player-host">
            <Player />
          </div>
        </aside>
      </div>

      <footer className="yl-bottom-bar">
        <div className="yl-bar-left" onClick={() => setShowVinyl(true)} title="点击展开全屏黑胶歌词页">
          <div className="yl-bar-cover">
            {activeSongInfo.cover ? <img src={activeSongInfo.cover} alt={activeSongInfo.name} /> : <span>🎵</span>}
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
              {playingNow ? "❚❚" : "▶"}
            </button>
          </div>
          <div className="yl-progress-row">
            <span className="yl-time">{formatTime(currentTime)}</span>
            <input type="range" className="yl-progress-slider" min={0} max={duration || 100} value={currentTime} onChange={handleSeek} />
            <span className="yl-time">{formatTime(duration)}</span>
          </div>
        </div>

        <div className="yl-bar-right">
          <div className="yl-volume-wrap">
            <button className="yl-icon-btn" onClick={toggleMute} title="静音/取消静音">
              {muted || volume === 0 ? "🔇" : volume < 0.5 ? "🔉" : "🔊"}
            </button>
            <div className="yl-volume-popup">
              <input type="range" className="yl-volume-slider" min={0} max={1} step={0.02} value={muted ? 0 : volume} onChange={handleVolumeChange} />
              <span className="yl-volume-val">{Math.round((muted ? 0 : volume) * 100)}%</span>
            </div>
          </div>
          <button className={`yl-lyric-toggle ${showFloatLyric ? "active" : ""}`} onClick={() => setShowFloatLyric((v) => !v)} title="开启/关闭透明桌面歌词">
            词
          </button>
        </div>
      </footer>

      {showRenewModal && (
        <div
          style={{ position: "fixed", inset: 0, zIndex: 9999, background: "rgba(7, 13, 20, 0.78)", backdropFilter: "blur(10px)", display: "flex", alignItems: "center", justifyContent: "center" }}
          onClick={() => setShowRenewModal(false)}
        >
          <div
            style={{ width: "380px", maxWidth: "90vw", background: "#121e28", border: "1px solid rgba(148, 163, 184, 0.22)", borderRadius: "16px", padding: "24px", boxShadow: "0 24px 60px rgba(0,0,0,0.6)", color: "#e2e8f0" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <span style={{ fontSize: "16px", fontWeight: 600 }}>🔑 会员卡密续费</span>
              <button onClick={() => setShowRenewModal(false)} style={{ background: "transparent", border: "none", color: "#94a3b8", fontSize: "16px", cursor: "pointer" }}>✕</button>
            </div>
            <div style={{ fontSize: "13px", color: "#94a3b8", marginBottom: "14px", lineHeight: 1.6 }}>
              当前账号：<strong style={{ color: "#f8fafc" }}>{username}</strong><br />
              到期时间：<strong style={{ color: "#8ce0c3" }}>{formatExpireDate(vipExpireAt)}</strong>
            </div>
            {renewError && (
              <div style={{ background: "rgba(185, 28, 28, 0.25)", border: "1px solid rgba(248, 113, 113, 0.4)", color: "#fecaca", padding: "8px 12px", borderRadius: "8px", fontSize: "13px", marginBottom: "12px" }}>
                {renewError}
              </div>
            )}
            <input
              value={renewCode}
              onChange={(e) => setRenewCode(e.target.value)}
              placeholder="请输入新的续费卡密（如 CM-XXXX）"
              style={{ width: "100%", boxSizing: "border-box", padding: "11px 14px", marginBottom: "16px", borderRadius: "10px", border: "1px solid rgba(148, 163, 184, 0.25)", background: "#0d161f", color: "#f8fafc", fontSize: "14px", outline: "none" }}
            />
            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
              <button onClick={() => setShowRenewModal(false)} style={{ padding: "8px 16px", borderRadius: "8px", border: "1px solid rgba(148, 163, 184, 0.3)", background: "transparent", color: "#cbd5e1", cursor: "pointer" }}>取消</button>
              <button disabled={renewLoading} onClick={handleSubmitRenew} style={{ padding: "8px 18px", borderRadius: "8px", border: "none", background: "#8ce0c3", color: "#0f172a", fontWeight: 600, cursor: renewLoading ? "not-allowed" : "pointer", opacity: renewLoading ? 0.7 : 1 }}>
                {renewLoading ? "核销中..." : "立即续费"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showVinyl && (
        <div className="yl-vinyl-modal">
          <div className="yl-vinyl-bg" style={activeSongInfo.cover ? { backgroundImage: `url(${activeSongInfo.cover})` } : undefined} />
          <div className="yl-vinyl-top">
            <button className="yl-vinyl-close" onClick={() => setShowVinyl(false)}>⌄ 收起播放器</button>
            <div className="yl-vinyl-badge">云律Music · 黑胶模式</div>
          </div>
          <div className="yl-vinyl-content">
            <div className="yl-vinyl-stage">
              <div className={`yl-tonearm ${playingNow ? "playing" : ""}`} />
              <div className={`yl-vinyl-disc ${playingNow ? "playing" : ""}`}>
                <div className="yl-vinyl-label">
                  {activeSongInfo.cover ? <img src={activeSongInfo.cover} alt={activeSongInfo.name} /> : <span>🎵</span>}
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
                    <p key={idx} className={line === activeLyricText ? "active" : ""}>{line}</p>
                  ))
                ) : (
                  <p className="yl-lyric-placeholder">正在同步歌词中...</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showFloatLyric && (
        <div
          className={`yl-float-lyric ${lyricLocked ? "locked" : ""} ${lyricBgOn ? "with-bg" : ""}`}
          style={{ transform: `translate(calc(-50% + ${lyricPos.x}px), ${lyricPos.y}px)` }}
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
          <div className="yl-float-text" style={{ fontSize: `${lyricFontSize}px` }}>{activeLyricText}</div>
        </div>
      )}
    </div>
  );
}
