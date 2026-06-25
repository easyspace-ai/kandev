import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import "@/app/globals.css";
import { StateProvider } from "@/components/state-provider";
import { AppShell } from "./app-shell";
import { loadBootPayload } from "./boot-payload";
import type { BootPayload } from "./boot-payload";
import { SpaRoutes } from "./spa-routes";
import { i18n } from "@/lib/i18n";
import { I18nLanguageSync } from "@/lib/i18n/i18n-language-sync";

function App({ payload }: { payload: BootPayload }) {
  return (
    <I18nextProvider i18n={i18n}>
      <StateProvider initialState={payload.initialState ?? {}}>
        <I18nLanguageSync />
        <AppShell>
          <SpaRoutes routeData={payload.routeData} />
        </AppShell>
      </StateProvider>
    </I18nextProvider>
  );
}

const root = document.getElementById("root");

if (!root) {
  throw new Error("Missing #root element");
}

void loadBootPayload().then((payload) => {
  createRoot(root).render(
    <StrictMode>
      <App payload={payload} />
    </StrictMode>,
  );
});
