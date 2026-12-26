import { useAmplitude } from "@/hooks/useAmplitude";
import { usePlayerStore } from "@/stores/usePlayerStore";
import { PlayList } from "../PlayList";
import { Lyrics } from "../Lyrics";
import type { Song } from "amplitudejs";
import { useShallow } from "zustand/react/shallow";

export type PlayerRef = {
  onAddDefaultPlaylist: (musicList: Song[]) => void;
};

export function Player() {
  const { setIsPlaying, next } = usePlayerStore(
    useShallow((state) => ({
      setIsPlaying: state.setIsPlaying,
      next: state.next,
    }))
  );

  const { initialized } = useAmplitude({
    onPlaying: () => {
      setIsPlaying(true);
    },
    onPause: () => {
      setIsPlaying(false);
    },
    onEnded: () => {
      next({ reason: "ended" });
    },
  });

  return (
    <div className="player-section w-full h-full flex flex-col overflow-hidden">
      {/* 隐藏原播放器卡片，仅保留歌词节点供黑胶页与桌面弹幕同步 */}
      <div className="current-song" style={{ display: "none" }}>
        {initialized && <Lyrics />}
      </div>
      <div className="flex-1 min-h-0 w-full overflow-hidden">
        <PlayList />
      </div>
    </div>
  );
}
