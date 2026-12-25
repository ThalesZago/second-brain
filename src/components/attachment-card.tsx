"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Download, FileText, ImageIcon, Loader2 } from "lucide-react";
import { AttachmentRef } from "@/lib/mock-data";
import { ApiError, attachmentObjectUrl, downloadAttachment } from "@/lib/api";

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const isImage = (a: AttachmentRef) => !!a.contentType?.startsWith("image/");

export function AttachmentCard({ attachment }: { attachment: AttachmentRef }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  /* Images preview inline. The bytes need the auth header, so they come back as
     an object URL rather than a plain src — and must be revoked on unmount. */
  useEffect(() => {
    if (!isImage(attachment)) return;
    let url: string | null = null;
    let cancelled = false;
    attachmentObjectUrl(attachment)
      .then((u) => {
        url = u;
        if (cancelled) URL.revokeObjectURL(u);
        else setPreview(u);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [attachment]);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      await downloadAttachment(attachment);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Falha ao baixar.");
    } finally {
      setBusy(false);
    }
  };

  const Icon = isImage(attachment) ? ImageIcon : FileText;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="attachment-card"
      style={{ background: "var(--s1)", border: "1px solid var(--b0)" }}
    >
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element -- blob URL from an authenticated fetch, not a static asset
        <img src={preview} alt={attachment.filename} className="attachment-preview" />
      )}
      <div className="attachment-row">
        <span className="attachment-icon" style={{ color: "#c4b5fd" }}>
          <Icon size={14} />
        </span>
        <span className="attachment-meta">
          <span className="attachment-name" style={{ color: "var(--fg)" }}>{attachment.filename}</span>
          <span className="attachment-size" style={{ color: "var(--fg3)" }}>{formatSize(attachment.sizeBytes)}</span>
        </span>
        <button
          onClick={save}
          disabled={busy}
          title="Baixar"
          className="attachment-download"
          style={{ color: "var(--fg2)" }}
        >
          {busy ? <Loader2 size={14} className="login-spinner" /> : <Download size={14} />}
        </button>
      </div>
      {error && <p className="attachment-error" style={{ color: "#f87171" }}>{error}</p>}
    </motion.div>
  );
}
