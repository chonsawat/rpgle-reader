import { memo, useEffect, useRef } from "react";
import type { KeyboardEvent } from "react";
import { styles } from "../styles";

interface SearchBarProps {
  query: string;
  matchCount: number;
  activeMatchIdx: number;
  onQueryChange: (value: string) => void;
  onNext: () => void;
  onPrev: () => void;
  onClose: () => void;
}

/** แถบค้นหาลอยตัว (Ctrl+F) สำหรับ FileViewer */
const SearchBar = memo(function SearchBar({
  query,
  matchCount,
  activeMatchIdx,
  onQueryChange,
  onNext,
  onPrev,
  onClose,
}: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (e.shiftKey) {
        onPrev();
      } else {
        onNext();
      }
    }
  };

  const countLabel =
    matchCount > 0 && activeMatchIdx >= 0
      ? `${activeMatchIdx + 1} / ${matchCount}`
      : "0 / 0";

  return (
    <div style={styles.searchBar} role="search" onClick={(e) => e.stopPropagation()}>
      <input
        ref={inputRef}
        type="text"
        value={query}
        placeholder="Find in file..."
        aria-label="Find in file"
        onChange={(e) => onQueryChange(e.target.value)}
        onKeyDown={handleKeyDown}
        style={styles.searchInput}
      />
      <span style={styles.searchCount}>{countLabel}</span>
      <button
        type="button"
        onClick={onPrev}
        disabled={matchCount === 0}
        style={styles.searchNavButton}
        title="Previous match (Shift+Enter)"
        aria-label="Previous match"
      >
        ↑
      </button>
      <button
        type="button"
        onClick={onNext}
        disabled={matchCount === 0}
        style={styles.searchNavButton}
        title="Next match (Enter)"
        aria-label="Next match"
      >
        ↓
      </button>
      <button
        type="button"
        onClick={onClose}
        style={styles.popupClose}
        title="Close search (Escape)"
        aria-label="Close search"
      >
        ✕
      </button>
    </div>
  );
});

export default SearchBar;
