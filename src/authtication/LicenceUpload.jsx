import { useRef, useState } from "react";
import { FaCloudUploadAlt, FaFileAlt, FaTimes } from "react-icons/fa";

const ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp";
const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 10 * 1024 * 1024; // Same limit as the backend upload.

const formatSize = (bytes) => bytes < 1024 * 1024
  ? `${Math.max(1, Math.round(bytes / 1024))} KB`
  : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export default function LicenceUpload({ file, onChange }) {
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const input = useRef(null);

  const choose = (selected) => {
    if (!selected) return;
    if (!ALLOWED_TYPES.includes(selected.type)) return setError("Choose a PDF, JPG, PNG or WebP file.");
    if (selected.size > MAX_BYTES) return setError("The file must be 10 MB or smaller.");
    setError("");
    onChange(selected);
  };
  const remove = () => { setError(""); onChange(null); input.current?.focus(); };

  return (
    <div className="pro-onboard-upload">
      <span className="pro-onboard-label" id="licence-upload-label">Licence / registration document</span>
      <div className="pro-onboard-upload-box">
        <label
          className={`pro-onboard-dropzone ${dragging ? "dragging" : ""} ${file ? "selected" : ""}`}
          onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => { event.preventDefault(); setDragging(false); choose(event.dataTransfer.files?.[0]); }}
        >
          {/* Clearing the value lets the same file be chosen again after removal. */}
          <input ref={input} type="file" accept={ACCEPT} aria-labelledby="licence-upload-label" aria-describedby="licence-upload-help"
            onChange={(event) => { choose(event.target.files?.[0]); event.target.value = ""; }} />
          <span className="pro-onboard-upload-icon" aria-hidden="true">{file ? <FaFileAlt /> : <FaCloudUploadAlt />}</span>
          <span className="pro-onboard-upload-text" id="licence-upload-help">
            <b>{file ? file.name : <><em>Click to upload</em> or drag and drop</>}</b>
            <small>{file ? `${formatSize(file.size)} · Click to change` : "PDF, JPG, PNG or WebP, up to 10 MB"}</small>
          </span>
        </label>
        {file && <button type="button" className="pro-onboard-upload-remove" onClick={remove} aria-label="Remove document"><FaTimes /></button>}
      </div>
      {error && <p className="pro-onboard-upload-error" role="alert">{error}</p>}
    </div>
  );
}
