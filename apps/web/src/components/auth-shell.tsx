import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { BrandMark } from "./brand-mark";
import { LanguageButton } from "./language-button";

export function AuthShell({children}: {children: ReactNode}) {
  return <main className="auth-page">
    <header><Link href="/" className="public-logo"><BrandMark/>LegalAI</Link><LanguageButton/></header>
    <div className="account-layout">
      <Image src="/justice.png" alt="" width={1536} height={1024} sizes="46vw"/>
      {children}
    </div>
  </main>;
}
