import { styles } from "../styles";

interface FabGroupProps {
  hasFile: boolean;
  showHelper: boolean;
  showSearch: boolean;
  showRuler: boolean;
  showDmlFilter: boolean;
  showOutline: boolean;
  showCallHierarchy: boolean;
  onToggleHelper: () => void;
  onToggleSearch: () => void;
  onToggleRuler: () => void;
  onToggleDmlFilter: () => void;
  onToggleOutline: () => void;
  onToggleCallHierarchy: () => void;
}

export default function FabGroup({
  hasFile,
  showHelper,
  showSearch,
  showRuler,
  showDmlFilter,
  showOutline,
  showCallHierarchy,
  onToggleHelper,
  onToggleSearch,
  onToggleRuler,
  onToggleDmlFilter,
  onToggleOutline,
  onToggleCallHierarchy,
}: FabGroupProps) {
  return (
    <div style={styles.fabGroup}>
      <button
        onClick={onToggleHelper}
        style={{ ...styles.fabButton, ...(showHelper ? styles.fabButtonActive : {}) }}
        title="Show keyboard shortcuts"
      >
        Help
      </button>
      {hasFile && (
        <>
          <button
            onClick={onToggleSearch}
            style={{ ...styles.fabButton, ...(showSearch ? styles.fabButtonActive : {}) }}
            title="Open search popup"
          >
            Search
          </button>
          <button
            onClick={onToggleRuler}
            style={{ ...styles.fabButton, ...(showRuler ? styles.fabButtonActive : {}) }}
            title="Toggle column ruler"
          >
            Ruler
          </button>
          <button
            onClick={onToggleDmlFilter}
            style={{ ...styles.fabButton, ...(showDmlFilter ? styles.fabButtonActive : {}) }}
            title="Toggle DML filter"
          >
            DML
          </button>
          <button
            onClick={onToggleOutline}
            style={{ ...styles.fabButton, ...(showOutline ? styles.fabButtonActive : {}) }}
            title="Toggle outline panel"
          >
            Outline
          </button>
          <button
            onClick={onToggleCallHierarchy}
            style={{ ...styles.fabButton, ...(showCallHierarchy ? styles.fabButtonActive : {}) }}
            title="Toggle call hierarchy"
          >
            Calls
          </button>
        </>
      )}
    </div>
  );
}
