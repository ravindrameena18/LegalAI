"use client";
import { useLanguage } from "@/lib/language-context";

export function LanguageButton() {
  const {isHindi,setLanguage} = useLanguage();
  return <button type="button" className="language-switch" onClick={() => setLanguage(isHindi ? "en" : "hi")}>
    <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.6" aria-hidden="true">
      <circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.5" ry="10"/><path d="M2 12h20"/>
    </svg>
    <span lang={isHindi ? "en" : "hi"}>{isHindi ? "English" : "हिंदी"}</span>
  </button>;
}
