import { styles } from "../styles";

export default function FileUpload({ fileName, onFileUpload }) {
  return (
    <div style={styles.uploadArea}>
      <label htmlFor="file-picker" style={styles.uploadButton}>
        Choose Text File
      </label>
      <input
        id="file-picker"
        type="file"
        accept=".txt,.md,.json,.csv,.log,.rpgle,.sqlrpgle"
        onChange={onFileUpload}
        style={styles.hiddenInput}
      />
      {fileName && <span style={styles.fileName}>📄 {fileName}</span>}
    </div>
  );
}
