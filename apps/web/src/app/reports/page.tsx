"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import {
  DownloadIcon,
  ExternalLinkIcon,
  FileTextIcon,
  PlusIcon,
  SearchIcon,
  UploadCloudIcon,
} from "@/components/icons";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { listReports, listDocuments, type ReportItem } from "@/lib/api-client";

const riskLabels = { LOW: "कम", MEDIUM: "मध्यम", HIGH: "उच्च", CRITICAL: "गंभीर" };

// The API also returns uploaded documents awaiting analysis, with analysis_id
// explicitly null. Their placeholder score is not an assessment.
function hasAnalysis(report: ReportItem) {
  return report.analysis_id !== null;
}

function printReport(button: HTMLButtonElement) {
  const card = button.closest("article");
  card?.setAttribute("data-print-report", "");
  try {
    window.print();
  } finally {
    card?.removeAttribute("data-print-report");
  }
}

export default function ReportsPage() {
  const { user } = useAuth();
  const { isHindi } = useLanguage();
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [retry, setRetry] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const userId = user?.id;
  const canAnalyze = user?.role === "LAWYER" || user?.role === "ADMIN";

  useEffect(() => {
    let current = true;
    if (!userId) return;

    async function loadReports() {
      try {
        const data = await listReports();
        if (current) {
          setReports(data);
          setUnavailable(false);
        }
      } catch {
        if (!current) return;
        setUnavailable(true);
        // Keep the source documents accessible if the reports service is down.
        const docs = await listDocuments().catch(() => []);
        if (current) {
          setReports(docs.map((doc) => ({
            id: doc.id,
            document_id: doc.id,
            document_name: doc.name,
            analysis_id: null,
            format: "pdf",
            status: doc.processing_status,
            risk_level: "LOW",
            risk_score: 0,
            created_at: doc.created_at,
          })));
        }
      } finally {
        if (current) setIsLoading(false);
      }
    }

    loadReports();
    return () => { current = false; };
  }, [userId, retry]);

  useEffect(() => {
    const handleDocDeleted = (e: Event) => {
      const deletedId = (e as CustomEvent<{ id: string }>).detail?.id;
      setReports((prev) => prev.filter((item) => item.document_id !== deletedId));
    };
    window.addEventListener("legalai:document-deleted", handleDocDeleted);
    return () => window.removeEventListener("legalai:document-deleted", handleDocDeleted);
  }, []);

  const heading = isHindi ? "कानूनी रिपोर्ट" : "Executive Legal Intelligence Brief";
  const query = search.trim().toLowerCase();
  const filteredReports = reports.filter((report) => {
    const ready = hasAnalysis(report) && report.status === "COMPLETED";
    if (!unavailable && status !== "all" && (status === "ready") !== ready) return false;
    return `${heading} ${report.document_name}`.toLowerCase().includes(query);
  });
  const searchLabel = isHindi ? "रिपोर्ट या दस्तावेज़ खोजें" : "Search reports or documents";

  return (
    <AppShell>
      <div className="reports-page-container">
        <header className="reports-header-bar">
          <div>
            <h1 className="reports-title">{isHindi ? "रिपोर्ट" : "Reports"}</h1>
            <p className="reports-subtitle">
              {isHindi
                ? "अपने दस्तावेज़ों का सारांश और जोखिम देखें या रिपोर्ट को PDF में सेव करें।"
                : "Review document summaries and risks, or save a report as a PDF."}
            </p>
          </div>
          {canAnalyze && (
            <Link href="/analysis" className="primary-button-modern">
              <PlusIcon size={18} />
              {isHindi ? "नई रिपोर्ट बनाएँ" : "Create report"}
            </Link>
          )}
        </header>

        {!isLoading && unavailable && (
          <div className="reports-warning" role="alert">
            <span>{isHindi ? "रिपोर्ट लोड नहीं हो सकीं।" : "We couldn’t load your reports."}</span>
            <button type="button" onClick={() => { setIsLoading(true); setRetry(retry + 1); }}>
              {isHindi ? "फिर कोशिश करें" : "Try again"}
            </button>
          </div>
        )}

        {reports.length > 0 && (
          <div className="reports-toolbar">
            <label className="toolbar-search-wrap">
              <SearchIcon size={18} className="toolbar-search-icon" />
              <input
                type="search"
                placeholder={searchLabel}
                aria-label={searchLabel}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="toolbar-search-input"
              />
            </label>
            {!unavailable && (
              <select
                aria-label={isHindi ? "रिपोर्ट की स्थिति" : "Report status"}
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="all">{isHindi ? "सभी रिपोर्ट" : "All reports"}</option>
                <option value="ready">{isHindi ? "तैयार" : "Completed"}</option>
                <option value="pending">{isHindi ? "बाकी" : "Not ready"}</option>
              </select>
            )}
            <span role="status">{isHindi ? `${filteredReports.length} परिणाम` : `${filteredReports.length} result${filteredReports.length === 1 ? "" : "s"}`}</span>
          </div>
        )}

        {isLoading ? (
          <div className="doc-loading-state" role="status">
            <span className="upload-spinner" />
            <p>{isHindi ? "रिपोर्ट लोड हो रही हैं…" : "Loading reports…"}</p>
          </div>
        ) : reports.length === 0 ? (
          !unavailable && <section className="reports-empty-note">
            <span className="report-card-icon"><FileTextIcon size={28} /></span>
            <h2>{isHindi ? "अभी कोई रिपोर्ट नहीं है" : "No reports yet"}</h2>
            <p>{canAnalyze
              ? (isHindi ? "पहले एक दस्तावेज़ अपलोड करें। उसका विश्लेषण करने पर रिपोर्ट यहाँ दिखेगी।" : "Upload a document and run an analysis. Your report will appear here.")
              : (isHindi ? "आपके दस्तावेज़ों की रिपोर्ट तैयार होने पर यहाँ दिखेगी।" : "Reports for your documents will appear here when they’re ready.")}</p>
            <Link href="/documents" className="doc-row-action-btn view-btn">
              <UploadCloudIcon size={18} />
              {isHindi ? "दस्तावेज़ अपलोड करें" : "Upload a document"}
            </Link>
          </section>
        ) : filteredReports.length === 0 ? (
          <section className="reports-empty-note">
            <SearchIcon size={24} />
            <h2>{isHindi ? "कोई रिपोर्ट नहीं मिली" : "No matching reports"}</h2>
            <button type="button" className="doc-row-action-btn view-btn" onClick={() => { setSearch(""); setStatus("all"); }}>
              {isHindi ? "सभी रिपोर्ट देखें" : "Show all reports"}
            </button>
          </section>
        ) : (
          <div className="reports-list-grid">
            {filteredReports.map((report) => {
              const analyzed = hasAnalysis(report);
              const processing = report.status === "PROCESSING";
              const openDocument = !canAnalyze || unavailable || (!analyzed && processing);
              const date = new Date(report.created_at).toLocaleDateString(isHindi ? "hi-IN" : "en-IN", {
                month: "short", day: "numeric", year: "numeric",
              });
              const fileName = report.document_name;
              const statusText = processing ? (isHindi ? "तैयार हो रही है" : "PROCESSING")
                : !analyzed ? (isHindi ? "विश्लेषण बाकी है" : "Awaiting analysis")
                : isHindi && report.status === "COMPLETED" ? "पूर्ण" : report.status;
              return (
                <article key={report.id} className="report-item-card">
                  <div className="report-card-top">
                    <span className="report-card-icon"><FileTextIcon size={22} /></span>
                    <div className="report-card-info">
                      <h2 className="report-name">
                        {analyzed && <span>{heading} — </span>}{fileName.replace(/\.[^/.]+$/, "")}
                      </h2>
                      <div className="report-submeta">
                        <span>{isHindi ? "दस्तावेज़:" : "Document:"} <strong>{fileName}</strong></span>
                        <span>{analyzed ? (isHindi ? "तैयार हुई:" : "Generated:") : (isHindi ? "अपलोड:" : "Uploaded:")} {date}</span>
                      </div>
                    </div>
                  </div>

                  {analyzed && report.summary && (
                    <details className="report-summary">
                      <summary>{isHindi ? "रिपोर्ट का सारांश" : "Report summary"}</summary>
                      <p>{report.summary}</p>
                    </details>
                  )}

                  <div className="report-card-footer">
                    {!unavailable && (
                      <div className="report-badges-wrap">
                        <span className={`status-pill status-${report.status.toLowerCase()}`}>{statusText}</span>
                        {analyzed && (
                          <span className={`risk-pill severity-${report.risk_level.toLowerCase()}`}>
                            {isHindi ? `${riskLabels[report.risk_level]} जोखिम` : `${report.risk_level} RISK`}
                          </span>
                        )}
                      </div>
                    )}
                    <div className="report-actions-wrap">
                      <Link
                        href={openDocument ? `/documents/${report.document_id}` : `/analysis?document_id=${report.document_id}`}
                        className="doc-row-action-btn view-btn"
                      >
                        <ExternalLinkIcon size={16} />
                        {openDocument ? (isHindi ? "दस्तावेज़ देखें" : "Open document")
                          : analyzed ? (isHindi ? "विश्लेषण देखें" : "View Analysis")
                          : (isHindi ? "विश्लेषण शुरू करें" : "Start analysis")}
                      </Link>
                      {analyzed && (
                        <button
                          type="button"
                          className="doc-row-action-btn"
                          onClick={(event) => printReport(event.currentTarget)}
                          disabled={report.status !== "COMPLETED"}
                          title={isHindi ? "प्रिंट करें या PDF में सेव करें" : "Print or save as PDF"}
                        >
                          <DownloadIcon size={16} />
                          {isHindi ? "PDF सेव करें" : "Export PDF"}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
