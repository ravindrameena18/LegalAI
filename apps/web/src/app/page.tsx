import Image from "next/image";
import Link from "next/link";
import styles from "./landing.module.css";

const DOWNLOADS = {
  windows: "https://github.com/ravindrameena18/LegalAI/releases/latest/download/LegalAI.exe",
  android: "https://github.com/ravindrameena18/LegalAI/releases/latest/download/LegalAI.apk",
};

function ArrowIcon({ down = false }: { down?: boolean }) {
  return down ? (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M10 2.75v9.5m0 0 3.5-3.5M10 12.25l-3.5-3.5M3.5 15v2.25h13V15" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ) : (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M4.25 10h11.5m0 0-4.5-4.5m4.5 4.5-4.5 4.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SparkleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none">
      <path d="M10 2.5 11.8 8l5.7 2-5.7 2-1.8 5.5L8.2 12l-5.7-2 5.7-2L10 2.5Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

function PlatformIcon({ kind }: { kind: "desktop" | "android" | "browser" }) {
  if (kind === "desktop") {
    return (
      <svg aria-hidden="true" viewBox="0 0 28 28" fill="none">
        <rect x="3.5" y="4.5" width="21" height="15" rx="2.5" stroke="currentColor" strokeWidth="1.6" />
        <path d="M10 24h8M14 19.5V24" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  if (kind === "android") {
    return (
      <svg aria-hidden="true" viewBox="0 0 28 28" fill="none">
        <rect x="7.5" y="3" width="13" height="22" rx="3" stroke="currentColor" strokeWidth="1.6" />
        <path d="M12 6h4m-2 15.5h.01" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg aria-hidden="true" viewBox="0 0 28 28" fill="none">
      <circle cx="14" cy="14" r="10.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.9 12h20.2M7 6.8c2.2 2 3.5 4.6 3.5 7.2 0 2.7-1.3 5.4-3.5 7.3M21 6.8c-2.2 2-3.5 4.6-3.5 7.2 0 2.7 1.3 5.4 3.5 7.3" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

function WorkspacePreview() {
  return (
    <div className={styles.preview} aria-hidden="true">
      <div className={styles.previewBar}>
        <span className={styles.previewBrand}><span className={styles.previewMark}>L</span> LegalAI</span>
        <span className={styles.previewStatus}><i /> Private workspace</span>
      </div>
      <div className={styles.previewContent}>
        <div className={styles.previewEyebrow}>DOCUMENT REVIEW <span>PDF · 18 PAGES</span></div>
        <h2>Commercial Services Agreement</h2>
        <p className={styles.previewMeta}>Uploaded just now <span>•</span> Ready for review</p>
        <div className={styles.reviewCard}>
          <div className={styles.reviewCardTop}><span className={styles.reviewSpark}><SparkleIcon /></span> Review snapshot <span className={styles.findingCount}>3 findings</span></div>
          <strong>Three clauses deserve a closer look</strong>
          <p>Key obligations and dates are grouped with links back to the source.</p>
          <div className={styles.findingRows}>
            <div><span className={styles.findingDot} /> Termination &amp; renewal <span>Review</span></div>
            <div><span className={styles.findingDotMuted} /> Liability cap <span>Note</span></div>
            <div><span className={styles.findingDotMuted} /> Notice period <span>Note</span></div>
          </div>
        </div>
        <div className={styles.previewFooter}><span>Source references stay in view</span><span className={styles.footerGlyph}><ArrowIcon /></span></div>
      </div>
      <span className={styles.previewGlow} />
    </div>
  );
}

export default function Home() {
  return (
    <main className={`${styles.page} legalai-landing`}>
      <div className={styles.ambient} aria-hidden="true" />
      <header className={styles.header}>
        <Link className={styles.brand} href="/" aria-label="LegalAI home">
          <Image src="/legalai-mark.png" alt="" aria-hidden="true" width={38} height={38} priority />
          <span><strong>LegalAI</strong><small>DOCUMENT INTELLIGENCE</small></span>
        </Link>
        <nav className={styles.nav} aria-label="Main navigation">
          <a href="#about">About</a>
          <a href="#platforms">Platforms</a>
          <Link className={styles.signIn} href="/login">Sign in <ArrowIcon /></Link>
        </nav>
      </header>

      <section className={styles.hero} id="about">
        <div className={styles.heroCopy}>
          <div className={styles.eyebrow}><span /> LEGAL DOCUMENT INTELLIGENCE</div>
          <h1>Clarity for the <em>details</em> that matter.</h1>
          <p className={styles.intro}>
            Review documents, compare versions and explore legal references in one focused workspace. LegalAI helps you find the important details while keeping the source close.
          </p>
          <div className={styles.heroActions}>
            <a href="#platforms" className={styles.primaryButton}>Choose your platform <ArrowIcon /></a>
            <a href="#capabilities" className={styles.secondaryButton}>See how it helps</a>
          </div>
          <p className={styles.heroNote}><span className={styles.noteMark}>✓</span> Your documents stay at the center of every review.</p>
        </div>
        <WorkspacePreview />
      </section>

      <section className={styles.platforms} id="platforms" aria-labelledby="platforms-title">
        <div className={styles.sectionHeading}>
          <div>
            <div className={styles.sectionEyebrow}>PICK UP WHERE YOU WORK</div>
            <h2 id="platforms-title">One workspace. Your choice.</h2>
          </div>
          <p>Choose the LegalAI experience that fits your day. Your account keeps your work together across devices.</p>
        </div>
        <div className={styles.platformGrid}>
          <article className={styles.platformCard}>
            <div className={styles.cardTop}><span className={styles.platformIcon}><PlatformIcon kind="android" /></span><span className={styles.cardNumber}>01</span></div>
            <div className={styles.cardCopy}>
              <p className={styles.platformType}>MOBILE APP</p>
              <h3>LegalAI for Android</h3>
              <p>Take document review and your workspace with you on the go.</p>
            </div>
            <a className={styles.cardAction} href={DOWNLOADS.android}>Download APK <ArrowIcon down /></a>
            <span className={styles.platformMeta}>Android 6.0 and later</span>
          </article>

          <article className={styles.platformCard}>
            <div className={styles.cardTop}><span className={styles.platformIcon}><PlatformIcon kind="desktop" /></span><span className={styles.cardNumber}>02</span></div>
            <div className={styles.cardCopy}>
              <p className={styles.platformType}>DESKTOP APP</p>
              <h3>LegalAI for Windows</h3>
              <p>A dedicated desktop workspace for longer reviews and focused work.</p>
            </div>
            <a className={styles.cardAction} href={DOWNLOADS.windows}>Download EXE <ArrowIcon down /></a>
            <span className={styles.platformMeta}>Windows · 64-bit</span>
          </article>

          <article className={`${styles.platformCard} ${styles.browserCard}`}>
            <div className={styles.cardTop}><span className={styles.platformIcon}><PlatformIcon kind="browser" /></span><span className={styles.cardNumber}>03</span></div>
            <div className={styles.cardCopy}>
              <p className={styles.platformType}>WEB WORKSPACE</p>
              <h3>Continue with Chrome</h3>
              <p>Open LegalAI in your browser. No installation needed.</p>
            </div>
            <Link className={styles.cardAction} href="/login">Continue to sign in <ArrowIcon /></Link>
            <span className={styles.platformMeta}>Secure account access</span>
          </article>
        </div>
      </section>

      <section className={styles.capabilities} id="capabilities" aria-label="LegalAI capabilities">
        <div><span className={styles.capabilityIcon}>01</span><span><strong>Review with structure</strong><small>Surface key terms, dates and obligations.</small></span></div>
        <div><span className={styles.capabilityIcon}>02</span><span><strong>Compare with context</strong><small>See changes across related documents.</small></span></div>
        <div><span className={styles.capabilityIcon}>03</span><span><strong>Keep findings together</strong><small>Bring research, notes and reports into view.</small></span></div>
      </section>

      <footer className={styles.footer}>
        <Link className={styles.footerBrand} href="/">LegalAI <span>·</span> Document intelligence</Link>
        <p>AI findings are a starting point, not legal advice. Verify important details against the original documents and current official sources.</p>
        <Link className={styles.footerSignIn} href="/login">Sign in <ArrowIcon /></Link>
      </footer>
    </main>
  );
}
