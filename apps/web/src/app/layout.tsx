import type { Metadata } from "next";
import { AuthProvider } from "@/lib/auth-context";
import { ThemeProvider } from "@/lib/theme-context";
import { LanguageProvider } from "@/lib/language-context";
import "./globals.css";
import "./workspace-layout.css";
import "./auth-shell.css";
import "./review-refresh.css";
import "./research-refresh.css";

export const metadata: Metadata = {
  title: {
    default: "LegalAI | Document Intelligence",
    template: "%s | LegalAI",
  },
  description: "Review legal documents, compare versions, and explore legal references in one focused LegalAI workspace.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="dark light" />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var t = localStorage.getItem('legalai-theme');
                  if (t === 'light' || t === 'dark' || t === 'dark-navy') {
                    document.documentElement.setAttribute('data-theme', t);
                    document.documentElement.style.colorScheme = t === 'light' ? 'light' : 'dark';
                  } else {
                    document.documentElement.setAttribute('data-theme', 'light');
                    document.documentElement.style.colorScheme = 'light';
                  }
                  var l = localStorage.getItem('legalai-language');
                  if (l === 'hi' || l === 'हिंदी (Hindi)') {
                    document.documentElement.lang = 'hi';
                  } else {
                    document.documentElement.lang = 'en';
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body>
        <ThemeProvider>
          <LanguageProvider>
            <AuthProvider>{children}</AuthProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
