"use client";

import { useEffect } from "react";
import { useAppStore } from "@/components/state-provider";
import { normalizeUiLanguage, syncI18nLanguage } from "@/lib/i18n";

export function I18nLanguageSync() {
  const uiLanguage = useAppStore((state) => state.userSettings.uiLanguage);

  useEffect(() => {
    syncI18nLanguage(normalizeUiLanguage(uiLanguage));
  }, [uiLanguage]);

  return null;
}
