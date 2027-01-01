import type { ChangeEventHandler } from "react";
import { styles } from "../styles";

interface FileUploadProps {
  fileName: string;
  onFileUpload: ChangeEventHandler<HTMLInputElement>;
}

export default function FileUpload({ fileName, onFileUpload }: FileUploadProps) {
  return (
    <div style={styles.uploadArea}>
      <span style={styles.uploadIcon} aria-hidden="true">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M4 16.5v1.75A1.75 1.75 0 0 0 5.75 20h12.5A1.75 1.75 0 0 0 20 18.25V16.5" />
        </svg>
      </span>
      <label htmlFor="file-picker" className="uploadButton" style={styles.uploadButton}>
        Choose File
      </label>
      <input
        id="file-picker"
        type="file"
        accept=".txt,.md,.json,.csv,.log,.rpgle,.sqlrpgle"
        onChange={onFileUpload}
        style={styles.hiddenInput}
      />
      <span style={styles.uploadHint}>
        Supported: .rpgle, .sqlrpgle, .txt, .md, .json, .csv, .log
      </span>
      {fileName && <span style={styles.fileName}>📄 {fileName}</span>}
    </div>
  );
}
