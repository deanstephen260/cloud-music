import { useEffect, useRef, useState } from "react";
import Amplitude from "amplitudejs";
import type { Song } from "amplitudejs";
import { Player } from "@/components/Player";
import { MusicList } from "@/components/MusicList";
import { Category } from "@/components/Category";
import { SearchMusic } from "@/components/Search";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { amplitudeAdapter } from "@/utils/AmplitudeAdapter";
import { toast } from "@/utils/toast";
import { useShallow } from "zustand/react/shallow";
import "./style.less";

const amp = Amplitude as any;

const TOP_TABS = [
  { label: "精选", keyword: "" },
  { label: "歌单广场", keyword: "热歌榜" },
  { label: "排行榜", keyword: "飙升榜" },
  { label: "歌手", keyword: "周杰伦" },
  { label: "经典", keyword: "经典老歌" },
  { label: "欧美", keyword: "欧美" },
  { label: "日语", keyword: "日语" },
  { label: "流行", keyword: "流行" },
];

const HERO_BANNERS = [
  { title: "周杰伦 · 嘉年华", keyword: "周杰伦", img: "/posters/banner-1.jpg", tag: "独家首发" },
  { title: "邓紫棋 · 启示录", keyword: "邓紫棋", img: "/posters/banner-2.jpg", tag: "热歌首发" },
  { title: "陈奕迅 · Fear and Dreams", keyword: "陈奕迅", img: "/posters/banner-3.jpg", tag: "经典专区" },
  { title: "林俊杰 · JJ20", keyword: "林俊杰", img: "/posters/banner-4.jpg", tag: "重磅推荐" },
  { title: "薛之谦 · 天外来物", keyword: "薛之谦", img: "/posters/banner-5.jpg", tag: "潮流精选" },
];

const OFFICIAL_PLAYLISTS = [
  { title: "全球榜单", desc: "全球热歌趋势 | 实时同步世界流行风向标", keyword: "热歌榜", plays: "2856.4万", img: "/posters/card-1.jpg", barBg: "#4a5568" },
  { title: "欧美流行歌", desc: "欧美流行新歌 | 节奏旋律领跑本周榜单", keyword: "欧美", plays: "2107.5万", img: "/posters/card-2.jpg", barBg: "#745b58" },
  { title: "日语歌单", desc: "霓虹都市夜色 | 治愈系J-Pop与动漫金曲", keyword: "日语", plays: "1635.2万", img: "/posters/card-3.jpg", barBg: "#9b5d73" },
  { title: "流行歌", desc: "全网流行热歌 | 每日必听宝藏单曲精选", keyword: "流行", plays: "2940.2万", img: "/posters/card-4.jpg", barBg: "#4c4338" },
  { title: "经典老歌", desc: "岁月留声机 | 那些百听不厌的怀旧金曲", keyword: "经典老歌", plays: "1984.7万", img: "/posters/card-5.jpg", barBg: "#c97a16" },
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
  const [activeNav, setActiveNav] = useState<"discover" | "category" | "list">("discover");
  const [activeTopTab, setActiveTopTab] = useState("精选");
  const [showPlaylistDrawer, setShowPlaylistDrawer] = useState(false);

  const [bannerIdx, setBannerIdx] = useState(0);
  const [bannerPaused, setBannerPaused] = useState(false);
  const [latestSongs, setLatestSongs] = useState<{ id: string; name: string; artist: string; cover: string }[]>([]);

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
  const [muted, setMuted] = useState(false);
  const lastVolumeRef = useRef(80);
  const [activeLyricText, setActiveLyricText] = useState("云律Music · 沉浸式音乐体验");
  const [allLyrics, setAllLyrics] = useState<string[]>([]);

  const [username] = useState<string>(() => {
    try {
      return JSON.parse(localStorage.getItem("cm_user_auth") || "{}").username || "未登录";
    } catch {
      return "未登录";
    }
  });

  const { addSongs, playSong, playingSong, isPlaying, togglePlayback, next, prev, volume, setVolume } = usePlayerStore(
    useShallow((state) => ({
      addSongs: state.addSongs,
      playSong: state.playSong,
      playingSong: state.playingSong,
      isPlaying: state.isPlaying,
      togglePlayback: state.togglePlayback,
      next: state.next,
      prev: state.prev,
      volume: state.volume,
      setVolume: state.setVolume,
    }))
  );

  const activeSongInfo = {
    name: playingSong?.name || "云律Music",
    artist: playingSong?.artist || "点击列表歌曲开始播放",
    cover: playingSong?.cover_art_url || "",
  };

  useEffect(() => {
    fetch("/api/public/latest")
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && Array.isArray(d.songs)) setLatestSongs(d.songs.slice(0, 20));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (bannerPaused) return;
    const t = window.setInterval(() => {
      setBannerIdx((i) => (i + 1) % HERO_BANNERS.length);
    }, 4500);
    return () => window.clearInterval(t);
  }, [bannerPaused]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const audio = getAudioEl();
      if (audio) {
        setCurrentTime(audio.currentTime || 0);
        setDuration(audio.duration || 0);
      }
      const playerEl = document.querySelector(".yl-drawer-host");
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

  const handleSelectPoster = (keyword: string) => {
    if (!keyword) return;
    setCategoryName(keyword);
    const listEl = document.querySelector(".yl-list-wrap");
    if (listEl) listEl.scrollIntoView({ behavior: "smooth", block: "start" });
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

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    if (isNaN(val)) return;
    setCurrentTime(val);
    if (duration > 0) {
      amplitudeAdapter.setSongPlayedPercentage(Math.min(100, Math.max(0, (val / duration) * 100)));
    }
    const audio = getAudioEl();
    if (audio) audio.currentTime = val;
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    setVolume(val);
    if (val > 0) lastVolumeRef.current = val;
    setMuted(val === 0);
    amplitudeAdapter.setVolume(val / 100);
  };

  const toggleMute = () => {
    if (muted || volume === 0) {
      const restore = lastVolumeRef.current || 80;
      setMuted(false);
      setVolume(restore);
      amplitudeAdapter.setVolume(restore / 100);
    } else {
      lastVolumeRef.current = volume;
      setMuted(true);
      setVolume(0);
      amplitudeAdapter.setVolume(0);
    }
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

  const visibleBanners = [
    HERO_BANNERS[bannerIdx],
    HERO_BANNERS[(bannerIdx + 1) % HERO_BANNERS.length],
  ];

  return (
    <div className="yl-app-shell">
      <div className="yl-main-body">
        <aside className="yl-sidebar">
          <div className="yl-brand" onClick={() => setActiveNav("discover")}>
            <div className="yl-brand-icon">♫</div>
            <span>云律Music</span>
          </div>

          <nav className="yl-nav-group">
            <button
              className={`yl-nav-item ${activeNav === "discover" ? "active" : ""}`}
              onClick={() => setActiveNav("discover")}
            >
              <span>🎵</span> 精选推荐
            </button>
            <button
              className={`yl-nav-item ${activeNav === "category" ? "active" : ""}`}
              onClick={() => setActiveNav("category")}
            >
              <span>📊</span> 排行榜 &amp; 歌手
            </button>
            <button
              className="yl-nav-item"
              onClick={() => {
                setActiveNav("discover");
                handleSelectPoster("热歌榜");
              }}
            >
              <span>🔥</span> 热门歌单
            </button>
            <button
  className={`yl-nav-item ${activeNav === "list" ? "active" : ""}`}
  onClick={() => setActiveNav("list")}
>
  <span>🎵</span> 歌曲列表
</button>

            <div className="yl-nav-divider" />

            <button className="yl-nav-item" onClick={() => setShowPlaylistDrawer((v) => !v)}>
              <span>❤️</span> 我的播放列表
            </button>
            <button className="yl-nav-item" onClick={() => setShowVinyl(true)}>
              <span>💿</span> 黑胶歌词页
            </button>
            <button
              className={`yl-nav-item ${showFloatLyric ? "active-soft" : ""}`}
              onClick={() => setShowFloatLyric((v) => !v)}
            >
              <span>💬</span> 桌面弹幕歌词
            </button>
            <button
              className={`yl-nav-item ${showRenewModal ? "active-soft" : ""}`}
              onClick={() => {
                setRenewError("");
                setShowRenewModal(true);
              }}
            >
              <span>🔑</span> 卡密续费
            </button>
          </nav>

          <div className="yl-account-card">
            <div className="yl-avatar">{username.slice(0, 1).toUpperCase()}</div>
            <div className="yl-account-meta">
              <div className="yl-account-name">{username}</div>
              <span className="yl-vip-tag">VIP 尊享</span>
            </div>
            <button
              className="yl-switch-btn"
              onClick={() => {
                localStorage.removeItem("cm_user_auth");
                location.reload();
              }}
            >
              切换
            </button>
          </div>
        </aside>

        <main className="yl-center-stage">
          <header className="yl-topbar">
            <div className="yl-search-wrap">
              <SearchMusic
                keyword={categoryName}
                onSearchComplete={(list) => {
                  setLoading(false);
                  setMusicList(list);
                }}
                onSearchStart={() => setLoading(true)}
              />
            </div>
            <div className="yl-topbar-right">
              <button
                className="yl-top-vip-btn"
                onClick={() => {
                  setRenewError("");
                  setShowRenewModal(true);
                }}
              >
                🔑 卡密续费
              </button>
              <span className="yl-top-user">{username}</span>
            </div>
          </header>

          <div className="yl-scroll-content">
            <div className="yl-top-tabs">
              {TOP_TABS.map((t) => (
                <button
                  key={t.label}
                  className={`yl-top-tab ${activeTopTab === t.label ? "active" : ""}`}
                  onClick={() => {
                    setActiveTopTab(t.label);
                    if (t.keyword) handleSelectPoster(t.keyword);
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <section
              className="yl-banner-section"
              onMouseEnter={() => setBannerPaused(true)}
              onMouseLeave={() => setBannerPaused(false)}
            >
              <div className="yl-banner-stage">
                <button
                  className="yl-banner-arrow left"
                  onClick={() => setBannerIdx((i) => (i - 1 + HERO_BANNERS.length) % HERO_BANNERS.length)}
                >
                  ‹
                </button>
                <div className="yl-banner-track">
                  {visibleBanners.map((b) => (
                    <div
                      key={b.keyword}
                      className="yl-banner-card"
                      onClick={() => handleSelectPoster(b.keyword)}
                    >
                      <img src={b.img} alt={b.title} />
                      <span className="yl-banner-tag">{b.tag}</span>
                    </div>
                  ))}
                </div>
                <button
                  className="yl-banner-arrow right"
                  onClick={() => setBannerIdx((i) => (i + 1) % HERO_BANNERS.length)}
                >
                  ›
                </button>
              </div>
              <div className="yl-banner-dots">
                {HERO_BANNERS.map((b, idx) => (
                  <button
                    key={b.keyword}
                    className={`yl-banner-dot ${idx === bannerIdx ? "active" : ""}`}
                    onClick={() => setBannerIdx(idx)}
                  />
                ))}
              </div>
            </section>

            <section className="yl-section">
              <h3 className="yl-section-title">官方歌单 &gt;</h3>
              <div className="yl-poster-grid">
                {OFFICIAL_PLAYLISTS.map((item) => (
                  <div key={item.title} className="yl-poster-card" onClick={() => handleSelectPoster(item.keyword)}>
                    <div className="yl-poster-img-wrap">
                      <img src={item.img} alt={item.title} />
                      <span className="yl-poster-plays">🎧 {item.plays}</span>
                      <span className="yl-poster-play-btn">▶</span>
                    </div>
                    <div className="yl-poster-caption" style={{ background: item.barBg }}>
                      {item.desc}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {latestSongs.length > 0 && (
              <section className="yl-section">
                <div className="yl-section-head">
                  <h3 className="yl-section-title">最新音乐 &gt;</h3>
                  <span className="yl-section-sub">精选 20 首 · 每周自动更新</span>
                </div>
                <div className="yl-latest-grid">
                  {latestSongs.map((song) => (
                    <div
                      key={song.id}
                      className="yl-latest-card"
                      onClick={() => handleSelectPoster(`${song.name} ${song.artist}`)}
                    >
                      <div className="yl-latest-cover">
                        {song.cover ? <img src={song.cover} alt={song.name} loading="lazy" /> : <span>🎵</span>}
                        <span className="yl-latest-play">▶</span>
                      </div>
                      <div className="yl-latest-info">
                        <div className="yl-latest-name">{song.name}</div>
                        <div className="yl-latest-meta">
                          <span className="yl-badge-hq">超清母带</span>
                          <span className="yl-badge-orig">原唱</span>
                          <span className="yl-latest-artist">{song.artist}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className={`yl-category-wrap ${activeNav === "category" ? "expanded" : ""}`}>
              <Category
                onSelectCategory={setCategoryName}
                onSearchComplete={(list) => {
                  setLoading(false);
                  setMusicList(list);
                }}
                onSearchStart={() => setLoading(true)}
              />
            </section>

            <section className="yl-list-wrap">
              <MusicList
                musicList={musicList}
                loading={loading}
                onPlayMusic={(music) => playSong(music)}
                onAddAllToPlaylist={(list) =>
                  toast.success({ description: `${addSongs(list)}首歌曲已添加到播放列表` })
                }
              />
            </section>
          </div>
        </main>

        <aside className={`yl-right-drawer ${showPlaylistDrawer ? "open" : ""}`}>
          <div className="yl-drawer-head">
            <span>播放列表</span>
            <button onClick={() => setShowPlaylistDrawer(false)}>✕</button>
          </div>
          <div className="yl-drawer-host">
            <Player />
          </div>
        </aside>
      </div>

      <footer className="yl-bottom-bar">
        <div className="yl-bar-left" onClick={() => setShowVinyl(true)} title="点击展开全屏黑胶歌词页">
          <div className={`yl-bar-cover ${isPlaying ? "spinning" : ""}`}>
            {activeSongInfo.cover ? <img src={activeSongInfo.cover} alt={activeSongInfo.name} /> : <span>🎵</span>}
          </div>
          <div className="yl-bar-meta">
            <div className="yl-bar-title">{activeSongInfo.name}</div>
            <div className="yl-bar-artist">{activeSongInfo.artist}</div>
          </div>
        </div>

        <div className="yl-bar-center">
          <div className="yl-bar-controls">
            <button className="yl-ctrl-sub" onClick={() => prev()} title="上一首">
              ⏮
            </button>
            <button className="yl-ctrl-main" onClick={() => togglePlayback()} title={isPlaying ? "暂停" : "播放"}>
              {isPlaying ? "❚❚" : "▶"}
            </button>
            <button className="yl-ctrl-sub" onClick={() => next()} title="下一首">
              ⏭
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

        <div className="yl-bar-right">
          <span className="yl-quality-pill">极高</span>
          <button
            className={`yl-lyric-toggle ${showFloatLyric ? "active" : ""}`}
            onClick={() => setShowFloatLyric((v) => !v)}
            title="桌面歌词"
          >
            词
          </button>
          <div className="yl-volume-wrap">
            <button className="yl-icon-btn" onClick={toggleMute} title="静音/取消静音">
              {muted || volume === 0 ? "🔇" : volume < 50 ? "🔉" : "🔊"}
            </button>
            <div className="yl-volume-popup">
              <input
                type="range"
                className="yl-volume-slider"
                min={0}
                max={100}
                step={1}
                value={muted ? 0 : volume}
                onChange={handleVolumeChange}
              />
              <span className="yl-volume-val">{Math.round(muted ? 0 : volume)}%</span>
            </div>
          </div>
          <button
            className={`yl-icon-btn ${showPlaylistDrawer ? "active" : ""}`}
            onClick={() => setShowPlaylistDrawer((v) => !v)}
            title="打开/收起播放列表"
          >
            ☰
          </button>
        </div>
      </footer>

      {showRenewModal && (
        <div className="yl-modal-mask" onClick={() => setShowRenewModal(false)}>
          <div className="yl-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="yl-modal-head">
              <span>🔑 会员卡密续费</span>
              <button onClick={() => setShowRenewModal(false)}>✕</button>
            </div>
            <div className="yl-modal-info">
              当前账号：<strong>{username}</strong>
              <br />
              到期时间：<strong className="yl-expire-text">{formatExpireDate(vipExpireAt)}</strong>
            </div>
            {renewError && <div className="yl-modal-err">{renewError}</div>}
            <input
              className="yl-modal-input"
              value={renewCode}
              onChange={(e) => setRenewCode(e.target.value)}
              placeholder="请输入新的续费卡密（如 CM-XXXX）"
            />
            <div className="yl-modal-actions">
              <button className="yl-btn-cancel" onClick={() => setShowRenewModal(false)}>
                取消
              </button>
              <button className="yl-btn-confirm" disabled={renewLoading} onClick={handleSubmitRenew}>
                {renewLoading ? "核销中..." : "立即续费"}
              </button>
            </div>
          </div>
        </div>
      )}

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
          <div className="yl-float-text" style={{ fontSize: `${lyricFontSize}px` }}>
            {activeLyricText}
          </div>
        </div>
      )}
    </div>
  );
}
