import type { ChangeEventHandler } from "react";
import { styles } from "../styles";

interface FileUploadProps {
  fileName: string;
  onFileUpload: ChangeEventHandler<HTMLInputElement>;
}

export default function FileUpload({ fileName, onFileUpload }: FileUploadProps) {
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
