"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useLanguage } from "@/lib/language-context";
import { LanguageButton } from "@/components/language-button";
import { BrandMark } from "@/components/brand-mark";
import { BookOpenIcon, CompareIcon, FileSearchIcon, SparklesIcon, DownloadIcon, MenuIcon, XIcon } from "@/components/icons";
import s from "./landing.module.css";

const release = "https://github.com/ravindrameena18/LegalAI/releases/latest/download/LegalAI.";

function Arrow() {
  return <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>;
}

export default function Home() {
  const {isHindi: hi} = useLanguage();
  const [open,setOpen] = useState(false);
  const links = [["features",hi?"सुविधाएँ":"Features"],["guide",hi?"कैसे इस्तेमाल करें":"How it works"],["platforms",hi?"डाउनलोड":"Download"]];
  const tools = [
    {Icon:FileSearchIcon, title:hi?"दस्तावेज़ समझें":"Review documents", text:hi?"ज़रूरी शर्तें, तारीखें और ज़िम्मेदारियाँ देखें।":"Find key clauses, dates and obligations.", path:"documents"},
    {Icon:SparklesIcon, title:hi?"AI से पूछें":"Ask LegalAI", text:hi?"अपनी फ़ाइल के बारे में हिंदी या अंग्रेज़ी में पूछें।":"Get answers based on your document.", path:"dashboard"},
    {Icon:CompareIcon, title:hi?"फ़ाइलें मिलाएँ":"Compare versions", text:hi?"दो प्रतियों के बीच हुए बदलाव देखें।":"Spot changes between two documents.", path:"compare"},
    {Icon:BookOpenIcon, title:hi?"कानूनी शोध":"Legal research", text:hi?"वकीलों के लिए फ़ैसलों और कानूनों की सूची।":"Explore cases and statutes with a lawyer account.", path:"research"}
  ];
  return <div className={s.page} onKeyDown={e=>{if(e.key==="Escape")setOpen(false)}}>
    <header className={s.header}>
      <div className={s.bar}>
        <Link href="/" className="public-logo"><BrandMark/>LegalAI</Link>
        <nav className={open?s.open:""} aria-label={hi?"मुख्य मेनू":"Main navigation"}>
          {links.map(([id,label])=><a key={id} href={"#"+id} onClick={()=>setOpen(false)}>{label}</a>)}
        </nav>
        <LanguageButton/>
        <Link className={s.login} href="/login">{hi?"साइन इन":"Sign in"}</Link>
        <button className={s.menu} aria-label={hi?"मेनू":"Menu"} aria-expanded={open} onClick={()=>setOpen(!open)}>{open?<XIcon/>:<MenuIcon/>}</button>
      </div>
    </header>
    <main onClick={()=>setOpen(false)}>
      <section className={s.hero}>
        <div>
          <p className={s.tag}><SparklesIcon size={19}/>{hi?"आपका AI कानूनी सहायक":"AI-powered legal assistant"}</p>
          <h1>{hi?"कानूनी दस्तावेज़":"Legal documents,"}<br/><em>{hi?"समझना आसान।":"made simple."}</em></h1>
          <p className={s.description}>{hi?"अपने दस्तावेज़ अपलोड करें, शर्तें समझें और बदलावों की तुलना करें। सवाल हिंदी या अंग्रेज़ी में पूछें।":"Understand contracts, compare versions and get clear answers to your questions in English or Hindi."}</p>
          <div className={s.actions}>
            <Link href="/register" className={s.primary}>{hi?"शुरू करें":"Get started"} <Arrow/></Link>
            <a href="#guide"><BookOpenIcon size={20}/>{hi?"कैसे इस्तेमाल करें":"How it works"}</a>
          </div>
        </div>
        <Image className={s.art} src="/justice.png" width={1536} height={1024} sizes="(max-width: 760px) 94vw, 52vw" preload alt=""/>
      </section>
      <section id="features" className={s.features}>
        <h2>{hi?"आप क्या करना चाहते हैं?":"What would you like to do?"}</h2>
        <div className={s.grid}>
          {tools.map(({Icon,title,text,path})=><Link key={path} href={"/"+path} className={s.tool}>
            <span><Icon size={26} strokeWidth={1.75}/></span><Arrow/>
            <h3>{title}</h3><p>{text}</p>
          </Link>)}
        </div>
      </section>
      <section id="guide" className={s.guide}>
        <h2>{hi?"कैसे इस्तेमाल करें":"How it works"}</h2>
        <ol>{(hi?["खाता बनाएँ या साइन इन करें।","डैशबोर्ड पर PDF, DOCX या TXT फ़ाइल अपलोड करें।","कोई सवाल पूछें, जैसे “इस अनुबंध की अवधि कितनी है?” जवाब मूल फ़ाइल से मिलाएँ।"]:["Create an account or sign in.","Upload a PDF, DOCX or TXT file from your dashboard.","Ask a question like “When does this agreement end?” Check the answer against the original."]).map(step=><li key={step}>{step}</li>)}</ol>
      </section>
      <section id="platforms" className={s.download}>
        <h2>{hi?"LegalAI डाउनलोड करें":"Download LegalAI"}</h2>
        <div className={s.actions}>
          <a href={release+"apk"}><DownloadIcon/>Android · APK</a>
          <a href={release+"exe"}><DownloadIcon/>Windows · EXE</a>
          <Link href="/login">{hi?"ब्राउज़र में खोलें":"Open in browser"} <Arrow/></Link>
        </div>
      </section>
    </main>
    <footer>{hi?"AI से मिली जानकारी में गलतियाँ हो सकती हैं। कानूनी सलाह के लिए वकील से संपर्क करें।":"LegalAI can make mistakes. Verify important details and consult a lawyer for legal advice."}</footer>
  </div>;
}
