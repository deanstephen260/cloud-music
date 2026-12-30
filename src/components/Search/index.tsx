import { Search } from "lucide-react";
import { useState } from "react";

type SearchMusicProps = {
  onSearch: (keyword: string) => void;
};

export function SearchMusic({ onSearch }: SearchMusicProps) {
  const [searchWord, setSearchWord] = useState("");

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const keyword = searchWord.trim();
    if (keyword) onSearch(keyword);
  };

  return (
    <form className="search-container flex items-center flex-1" onSubmit={handleSearch}>
      <input
        type="text"
        className="search-input flex-1"
        placeholder="搜索音乐、歌手、专辑..."
        value={searchWord}
        onChange={(e) => setSearchWord(e.target.value)}
      />
      <button className="search-btn flex shrink-0" type="submit" aria-label="搜索">
        <Search size={16} />
      </button>
    </form>
  );
}
