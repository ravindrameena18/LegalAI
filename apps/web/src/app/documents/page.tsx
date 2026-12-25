"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { DeleteConfirmModal } from "@/components/delete-confirm-modal";
import { DocumentRow } from "@/components/document-row";
import { SearchIcon, UploadCloudIcon, XIcon } from "@/components/icons";
import { PasswordPromptModal } from "@/components/password-prompt-modal";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { handleDocumentDeletedInChatStore } from "@/lib/chat-store";
import {
  ApiError,
  deleteDocument,
  getDocumentDownloadUrl,
  listDocuments,
  uploadDocument,
  type DocumentDetail,
  type DocumentItem,
} from "@/lib/api-client";

export default function DocumentsPage() {
  const { user } = useAuth();
  const { isHindi } = useLanguage();
  const canAnalyze = user?.role === "LAWYER" || user?.role === "ADMIN";
  const [dragging, setDragging] = useState(false);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);
  const [passwordPromptDoc, setPasswordPromptDoc] = useState<DocumentItem | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const params = new URLSearchParams(window.location.search);
        const notice = params.get("notice");
        if (notice) setNoticeMessage(notice);
      } catch {}
    }
  }, []);

  // Deletion modal state
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Filters & Search
  const [search, setSearch] = useState("");
  const [filterTab, setFilterTab] = useState<"all" | "pdf" | "docx" | "txt" | "ready" | "processing">("all");
  const [sortBy, setSortBy] = useState<"newest" | "oldest" | "name">("newest");

  // Uploading state
  const [isUploading, setIsUploading] = useState(false);
  const [analyzingDocId, setAnalyzingDocId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    let isMounted = true;
    if (!user) return;

    listDocuments()
      .then((data) => {
        if (isMounted) setDocuments(data);
      })
      .catch((err: unknown) => {
        if (isMounted) {
          setError(
            err instanceof ApiError
              ? err.detail
              : err instanceof Error
                ? err.message
                : "Failed to load documents.",
          );
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [user?.id]);

  // Listen for document deletion events from other parts of the UI
  useEffect(() => {
    const handleDocDeleted = (e: Event) => {
      const customEvent = e as CustomEvent<{ id: string; name: string }>;
      const deletedId = customEvent.detail?.id;
      if (deletedId) {
        setDocuments((prev) => prev.filter((d) => d.id !== deletedId));
      }
    };
    window.addEventListener("legalai:document-deleted", handleDocDeleted);
    return () => window.removeEventListener("legalai:document-deleted", handleDocDeleted);
  }, []);

  const handleUploadClick = () => {
    setError(null);
    setSuccessMessage(null);
    fileInputRef.current?.click();
  };

  const handleUpload = async (file?: File) => {
    if (!file || isUploading) return;
    setSuccessMessage(null);

    const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
    if (![".pdf", ".docx", ".txt"].includes(ext)) {
      setError(isHindi ? "PDF, DOCX या TXT फ़ाइल चुनें।" : `Unsupported file format '${ext}'. Please choose a PDF, DOCX, or TXT document.`);
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      setError(isHindi ? "फ़ाइल का आकार 25 MB तक होना चाहिए।" : "File exceeds the 25 MB maximum size limit.");
      return;
    }

    setIsUploading(true);
    setError(null);
    try {
      const newDoc = await uploadDocument(file);
      setDocuments((prev) => [newDoc, ...prev]);
      setSearch("");
      setFilterTab("all");
      setSortBy("newest");
      if (newDoc.processing_status === "password_required") {
        setPasswordPromptDoc(newDoc);
      } else {
        setSuccessMessage(isHindi ? `“${newDoc.name}” अपलोड हो गया है।` : `Document "${newDoc.name}" uploaded successfully.`);
      }
    } catch (err: unknown) {
      setError(
        err instanceof ApiError
          ? err.detail
          : err instanceof Error
            ? err.message
            : "Failed to upload document.",
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handlePasswordUnlockSuccess = (unlockedDoc: DocumentDetail) => {
    setPasswordPromptDoc(null);
    setDocuments((prev) =>
      prev.map((d) => (d.id === unlockedDoc.id ? { ...d, ...unlockedDoc } : d))
    );
    setSuccessMessage(isHindi ? `“${unlockedDoc.name}” अनलॉक हो गया है।` : `Document "${unlockedDoc.name}" unlocked and processed successfully.`);
  };

  const handleAnalyze = (docId: string) => {
    setAnalyzingDocId(docId);
    router.push(`/analysis?document_id=${docId}&auto=true`);
  };

  const handleDeleteTrigger = (docId: string, name: string) => {
    setDeleteTarget({ id: docId, name });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;

    setIsDeleting(true);
    setError(null);
    setSuccessMessage(null);
    setNoticeMessage(null);

    try {
      await deleteDocument(deleteTarget.id);

      // Immediately update local UI
      setDocuments((prev) => prev.filter((d) => d.id !== deleteTarget.id));

      // Clean up chat session mappings
      handleDocumentDeletedInChatStore(deleteTarget.id, user?.id || "guest");

      // Notify other components (AppShell sidebar, chat workspace, selectors)
      window.dispatchEvent(
        new CustomEvent("legalai:document-deleted", {
          detail: { id: deleteTarget.id, name: deleteTarget.name },
        }),
      );

      setSuccessMessage(isHindi ? "दस्तावेज़ हटा दिया गया है।" : "Document deleted successfully.");
      setDeleteTarget(null);
    } catch (err: unknown) {
      setError(
        err instanceof ApiError
          ? err.detail
          : err instanceof Error
            ? err.message
            : "Failed to delete document. Please try again.",
      );
    } finally {
      setIsDeleting(false);
    }
  };

  // Filter & search logic
  const filteredDocuments = useMemo(() => {
    return documents
      .filter((doc) => {
        // Search filter
        if (search.trim() && !doc.name.toLowerCase().includes(search.trim().toLowerCase())) {
          return false;
        }
        // Category tab filter
        if (filterTab === "pdf") return doc.file_type.toLowerCase() === "pdf";
        if (filterTab === "docx") return doc.file_type.toLowerCase() === "docx";
        if (filterTab === "txt") return doc.file_type.toLowerCase() === "txt";
        if (filterTab === "ready") return doc.processing_status.toLowerCase() === "ready";
        if (filterTab === "processing") return doc.processing_status.toLowerCase() === "processing";
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "name") return a.name.localeCompare(b.name);
        if (sortBy === "oldest") return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
  }, [documents, search, filterTab, sortBy]);

  return (
    <AppShell>
      <div className="doc-library-container">
        {/* Hidden file input */}
        <input
          type="file"
          ref={fileInputRef}
          onChange={(event) => {
            void handleUpload(event.target.files?.[0]);
            event.target.value = "";
          }}
          accept=".pdf,.docx,.txt"
          hidden
          aria-label={isHindi ? "दस्तावेज़ अपलोड करें" : "Upload document file input"}
        />

        <header className="doc-library-header">
          <div>
            <h1 className="review-title">{isHindi ? "दस्तावेज़" : "Documents"}</h1>
            <p className="review-subtitle">
              {isHindi
                ? "फ़ाइल खोलकर उसके बारे में सवाल पूछें या दो दस्तावेज़ों की तुलना करें।"
                : "Open a file to ask questions or compare two versions side by side."}
            </p>
          </div>
          {documents.length > 0 && (
            <button className="review-primary" type="button" onClick={handleUploadClick} disabled={isUploading}>
              <UploadCloudIcon size={18} />
              {isUploading ? (isHindi ? "अपलोड हो रहा है…" : "Uploading…") : (isHindi ? "दस्तावेज़ अपलोड करें" : "Upload document")}
            </button>
          )}
        </header>

        {noticeMessage && (
          <div className="review-alert" role="status">
            <span>{noticeMessage}</span>
            <button type="button" aria-label={isHindi ? "बंद करें" : "Dismiss notice"} onClick={() => setNoticeMessage(null)}>
              <XIcon />
            </button>
          </div>
        )}
        {error && <div className="review-alert" role="alert">{error}</div>}
        {successMessage && (
          <div className="review-alert" role="status">
            <span>{successMessage}</span>
            <button type="button" aria-label={isHindi ? "बंद करें" : "Dismiss message"} onClick={() => setSuccessMessage(null)}>
              <XIcon />
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="doc-loading-state" role="status">
            <span className="upload-spinner" />
            <p>{isHindi ? "दस्तावेज़ लोड हो रहे हैं…" : "Loading your documents…"}</p>
          </div>
        ) : !documents.length ? (
          <button
            type="button"
            className="review-dropzone"
            data-dragging={dragging}
            disabled={isUploading}
            onClick={handleUploadClick}
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              if (event.dataTransfer.files.length > 1) {
                setError(isHindi ? "एक बार में एक दस्तावेज़ चुनें।" : "Choose one document at a time.");
                return;
              }
              void handleUpload(event.dataTransfer.files[0]);
            }}
          >
            <span className="review-icon"><UploadCloudIcon size={30} /></span>
            <strong>{isHindi ? "अपना पहला दस्तावेज़ अपलोड करें" : "Upload your first document"}</strong>
            <span>{isHindi ? "फ़ाइल यहाँ छोड़ें या अपने डिवाइस से चुनें।" : "Drop a file here or choose one from your device."}</span>
            <span className="review-primary">
              {isUploading ? (isHindi ? "अपलोड हो रहा है…" : "Uploading…") : (isHindi ? "फ़ाइल चुनें" : "Choose file")}
            </span>
            <small>PDF, DOCX, TXT · {isHindi ? "अधिकतम 25 MB" : "Up to 25 MB"}</small>
          </button>
        ) : (
          <>
            <div className="doc-library-toolbar">
              <div className="toolbar-search-wrap">
                <SearchIcon size={18} />
                <input
                  type="text"
                  aria-label={isHindi ? "दस्तावेज़ खोजें" : "Search documents"}
                  placeholder={isHindi ? "नाम से दस्तावेज़ खोजें…" : "Search documents by name…"}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="toolbar-search-input"
                />
                {search && (
                  <button type="button" className="clear-search-btn" onClick={() => setSearch("")}
                    aria-label={isHindi ? "खोज हटाएँ" : "Clear search"}>
                    <XIcon size={16} />
                  </button>
                )}
              </div>
              <select
                value={filterTab}
                onChange={(e) => setFilterTab(e.target.value as typeof filterTab)}
                aria-label={isHindi ? "दस्तावेज़ फ़िल्टर करें" : "Filter documents"}
              >
                <option value="all">{isHindi ? "सभी फ़ाइलें" : "All files"} ({documents.length})</option>
                <option value="pdf">PDF</option>
                <option value="docx">DOCX</option>
                <option value="txt">TXT</option>
                <option value="ready">{isHindi ? "तैयार" : "Ready"}</option>
                <option value="processing">{isHindi ? "प्रक्रिया जारी" : "Processing"}</option>
              </select>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                aria-label={isHindi ? "क्रम चुनें" : "Sort documents"}
              >
                <option value="newest">{isHindi ? "नवीनतम पहले" : "Newest first"}</option>
                <option value="oldest">{isHindi ? "पुराने पहले" : "Oldest first"}</option>
                <option value="name">{isHindi ? "नाम के अनुसार" : "Alphabetical"}</option>
              </select>
            </div>
            {filteredDocuments.length === 0 ? (
              <div className="doc-empty-state">
                <span className="review-icon"><SearchIcon size={26} /></span>
                <h3>{isHindi ? "कोई मेल खाता दस्तावेज़ नहीं मिला" : "No matching documents"}</h3>
                <p>{isHindi ? "दूसरे नाम से खोजें या फ़िल्टर हटाएँ।" : "Try another name or clear the filter."}</p>
                <button type="button" className="review-secondary" onClick={() => { setSearch(""); setFilterTab("all"); }}>
                  {isHindi ? "सभी दस्तावेज़ दिखाएँ" : "Show all documents"}
                </button>
              </div>
            ) : (
              <div className="doc-library-list">
                {filteredDocuments.map((doc) => (
                  <DocumentRow
                    key={doc.id}
                    document={doc}
                    onAnalyze={canAnalyze ? handleAnalyze : undefined}
                    onDelete={handleDeleteTrigger}
                    onUnlock={setPasswordPromptDoc}
                    downloadUrl={getDocumentDownloadUrl(doc.id)}
                    isAnalyzing={analyzingDocId === doc.id}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Destructive Delete Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={!!deleteTarget}
        documentName={deleteTarget?.name || ""}
        isDeleting={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!isDeleting) setDeleteTarget(null);
        }}
      />

      {/* Password Prompt Modal for Encrypted PDFs */}
      <PasswordPromptModal
        isOpen={!!passwordPromptDoc}
        document={passwordPromptDoc}
        onSuccess={handlePasswordUnlockSuccess}
        onCancel={() => setPasswordPromptDoc(null)}
      />
    </AppShell>
  );
}
