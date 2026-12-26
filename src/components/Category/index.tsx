import { kugouSingerData } from "@/mock/kugouSinger";
import { CategoryWangyiyun } from "./Wangyiyun";
import "./style.css";
import type { Song } from "amplitudejs";
import { useState } from "react";

type CategoryProps = {
  onSelectCategory: (singername: string) => void;
  onSearchStart: () => void;
  onSearchComplete: (list: Song[]) => void;
};

const initialSingerList = kugouSingerData.info[0]?.singer ?? [];

export function Category(props: CategoryProps) {
  const { onSelectCategory, onSearchComplete, onSearchStart } = props;
  const [singerList, setSingerList] = useState<any[]>(initialSingerList);
  const showSinger = (singer: any) => {
    setSingerList(singer.singer);
  };
  const handleSearch = (keyword: string) => {
    onSelectCategory?.(keyword);
  };
  return (
    <div className="flex flex-col gap-2 category-list-wrap">
      <CategoryWangyiyun
        onSearchComplete={onSearchComplete}
        onSearchStart={onSearchStart}
      />
      <div className="flex gap-2 flex-wrap">
        <span className="flex shrink-0 py-0.5">歌曲类型: </span>
        <div className="flex-1 gap-1 flex flex-wrap">
          {kugouSingerData.enu_list.types.map((item) => {
            const { value } = item;
            return (
              <button
                className="shrink-0 cursor-pointer category-button"
                key={value}
                onClick={() => handleSearch(value)}
              >
                {value}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex gap-2 flex-wrap">
        <span className="flex shrink-0 py-0.5">歌手类型: </span>
        <div className="flex-1 gap-1 flex flex-wrap">
          {kugouSingerData.enu_list.sextypes.map((item) => {
            const { value } = item;
            return (
              <button
                className="shrink-0 cursor-pointer category-button"
                key={value}
                onClick={() => handleSearch(value)}
              >
                {value}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex gap-2 flex-wrap">
        <span className="flex shrink-0 py-0.5">歌手分类: </span>
        <div className="flex-1 gap-1 flex flex-wrap">
          {kugouSingerData.info.map((item, index) => {
            const { title } = item;
            return (
              <button
                onClick={() => showSinger(item)}
                className="shrink-0 cursor-pointer category-button"
                key={index}
              >
                {title}
              </button>
            );
          })}
        </div>
      </div>
      {/* 去掉了 w-77 和换行限制，改为单排横向铺满，歌曲列表同步上移 */}
      <div className="flex flex-nowrap gap-3 overflow-x-auto w-full pb-1">
        {singerList.map((item) => {
          const { imgurl, singername, singerid } = item;
          const url = imgurl.replace("{size}", "100");
          return (
            <div
              className="flex flex-col items-center gap-1 cursor-pointer w-14 shrink-0 p-1 hover:bg-white/10 rounded-sm group/song-item"
              key={singerid}
              onClick={() => handleSearch(singername)}
              title={singername}
            >
              <img
                className="w-[40px] h-[40px] rounded-[4px]"
                src={url}
                alt={singername}
              />
              <span className="text-center truncate w-full text-[11px] group-hover/song-item:text-[#03dd6c]">
                {singername}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
