import type { ReactNode } from "react";
import { BrandMark } from "./brand-mark";

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page">
      <aside className="auth-story" aria-label="About LegalAI">
        <div className="auth-brand" aria-label="LegalAI Document Intelligence">
          <BrandMark className="auth-brand-mark" />
          <span className="auth-brand-copy">
            <strong>LegalAI</strong>
            <small>Document intelligence</small>
          </span>
        </div>

        <div className="auth-story-content">
          <p className="auth-story-kicker">Clarity for complex agreements</p>
          <h2>Review the details. Keep the context.</h2>
          <p className="auth-story-intro">
            Bring document analysis, version comparison and reports into one focused workspace.
          </p>

          <ol className="auth-workflow-list">
            <li>
              <span className="auth-step-number">01</span>
              <span><strong>Read with structure</strong><small>Key terms, dates and obligations in view.</small></span>
            </li>
            <li>
              <span className="auth-step-number">02</span>
              <span><strong>Compare versions</strong><small>See changes across related documents.</small></span>
            </li>
            <li>
              <span className="auth-step-number">03</span>
              <span><strong>Share a clear record</strong><small>Keep findings together in a report.</small></span>
            </li>
          </ol>
        </div>

        <p className="auth-story-note">
          Built to support careful review. LegalAI does not replace independent legal judgment.
        </p>
      </aside>

      <section className="auth-main" aria-label="Account access">
        <div className="auth-compact-brand" aria-hidden="true">
          <BrandMark className="auth-brand-mark" />
          <span className="auth-brand-copy"><strong>LegalAI</strong><small>Document intelligence</small></span>
        </div>
        <div className="auth-form-wrap">{children}</div>
        <p className="auth-disclaimer">Your review remains your responsibility. Confirm important findings against the source document.</p>
      </section>
    </main>
  );
}
