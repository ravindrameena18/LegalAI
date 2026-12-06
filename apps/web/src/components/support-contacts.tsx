"use client";

import { useLanguage } from "@/lib/language-context";

export function SupportContacts() {
  const { t } = useLanguage();

  return <p className="support-contact-guidance">{t("help_page.support_modal_desc")}</p>;
}
