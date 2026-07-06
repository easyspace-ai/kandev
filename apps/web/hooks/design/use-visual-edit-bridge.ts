"use client";

import { useCallback, useEffect } from "react";
import { isPreviewIframeMessage } from "@/lib/design/preview-iframe-bridge";
import type {
  BridgeToParentMessage,
  SelectedElement,
  VisualEditMode,
} from "@/lib/design/visual-edit/types";
import type { SourceMappingStatus } from "@/hooks/design/use-visual-edit";

interface MessageHandlerDeps {
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  previewOrigin: string | null;
  active: boolean;
  sourceMappingStatus: SourceMappingStatus;
  sendToIframe: (msg: Record<string, unknown>) => void;
  setBridgeReady: (v: boolean) => void;
  setMode: (v: VisualEditMode | ((prev: VisualEditMode) => VisualEditMode)) => void;
  setSelectedElement: (
    v: SelectedElement | null | ((prev: SelectedElement | null) => SelectedElement | null),
  ) => void;
  setSelectedPanelId: (v: string | null) => void;
  setSourceMappingStatus: (
    v: SourceMappingStatus | ((prev: SourceMappingStatus) => SourceMappingStatus),
  ) => void;
  enablePendingRef: React.MutableRefObject<boolean>;
  pendingReselectSelectorRef: React.MutableRefObject<string | null>;
  handleElementSelected: (element: SelectedElement) => void;
}

function createMessageHandler(deps: MessageHandlerDeps) {
  return (event: MessageEvent) => {
    if (!isPreviewIframeMessage(event, deps.iframeRef, deps.previewOrigin)) return;
    const msg = event.data as BridgeToParentMessage;
    if (!msg || !msg.type || !msg.type.startsWith("visual-edit:")) return;
    const { type } = msg;
    if (type === "visual-edit:ready") {
      deps.setBridgeReady(true);
      if (deps.sourceMappingStatus === "reconnecting") deps.setSourceMappingStatus("ready");
      if (deps.enablePendingRef.current) {
        deps.enablePendingRef.current = false;
        deps.sendToIframe({ type: "visual-edit:enable-selection" });
      }
      if (deps.pendingReselectSelectorRef.current) {
        const sel = deps.pendingReselectSelectorRef.current;
        deps.pendingReselectSelectorRef.current = null;
        deps.sendToIframe({ type: "visual-edit:highlight-element", selector: sel });
      }
      return;
    }
    if (type === "visual-edit:panel-selected") {
      deps.setSelectedPanelId(msg.panelId);
      deps.setSelectedElement(null);
      deps.setMode("editing");
      return;
    }
    if (type === "visual-edit:element-selected") {
      deps.handleElementSelected(msg.element);
      return;
    }
    if (type === "visual-edit:element-deselected") {
      deps.setSelectedElement(null);
      deps.setMode(deps.active ? "selecting" : "idle");
      deps.setSourceMappingStatus("ready");
      return;
    }
    if (type === "visual-edit:parent-selected") {
      deps.setSelectedElement(msg.element);
      deps.setSourceMappingStatus((prev) => {
        if (prev === "enabling" || prev === "restarting" || prev === "reconnecting") return prev;
        if (!msg.element) return "ready";
        return msg.element.sourceLocation ? "ready" : "missing";
      });
    }
  };
}

interface UseVisualEditBridgeOptions {
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  previewUrl?: string | null;
  previewOrigin?: string | null;
  active: boolean;
  setBridgeReady: (v: boolean) => void;
  setMode: (v: VisualEditMode | ((prev: VisualEditMode) => VisualEditMode)) => void;
  setSelectedElement: (
    v: SelectedElement | null | ((prev: SelectedElement | null) => SelectedElement | null),
  ) => void;
  setSelectedPanelId: (v: string | null) => void;
  setSourceMappingStatus: (
    v: SourceMappingStatus | ((prev: SourceMappingStatus) => SourceMappingStatus),
  ) => void;
  setSourceMappingError: (v: string | null) => void;
  enablePendingRef: React.MutableRefObject<boolean>;
  pendingReselectSelectorRef: React.MutableRefObject<string | null>;
  pendingAutoSaveRef: React.MutableRefObject<boolean>;
  sourceMappingStatus: SourceMappingStatus;
  handleElementSelected: (element: SelectedElement) => void;
}

export function useVisualEditBridge({
  iframeRef,
  previewUrl,
  previewOrigin = null,
  active,
  setBridgeReady,
  setMode,
  setSelectedElement,
  setSelectedPanelId,
  setSourceMappingStatus,
  setSourceMappingError,
  enablePendingRef,
  pendingReselectSelectorRef,
  pendingAutoSaveRef,
  sourceMappingStatus,
  handleElementSelected,
}: UseVisualEditBridgeOptions) {
  const sendToIframe = useCallback(
    (message: Record<string, unknown>) => {
      iframeRef.current?.contentWindow?.postMessage(message, "*");
    },
    [iframeRef],
  );

  const reloadPreviewIframe = useCallback(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    const base = previewUrl ?? iframe.src;
    if (!base) return;
    try {
      const url = new URL(base, window.location.origin);
      url.searchParams.set("_ve", Date.now().toString());
      iframe.src = url.toString();
    } catch {
      iframe.src = `${base}${base.includes("?") ? "&" : "?"}_ve=${Date.now()}`;
    }
    setBridgeReady(false);
    enablePendingRef.current = true;
    setSourceMappingStatus("reconnecting");
  }, [iframeRef, previewUrl]);

  useEffect(() => {
    const handleMessage = createMessageHandler({
      iframeRef,
      previewOrigin,
      active,
      sourceMappingStatus,
      sendToIframe,
      setBridgeReady,
      setMode,
      setSelectedElement,
      setSelectedPanelId,
      setSourceMappingStatus,
      enablePendingRef,
      pendingReselectSelectorRef,
      handleElementSelected,
    });
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [active, iframeRef, previewOrigin, sendToIframe, sourceMappingStatus]);

  useEffect(() => {
    if (active) {
      setMode("selecting");
      setSelectedElement(null);
      enablePendingRef.current = true;
      sendToIframe({ type: "visual-edit:enable-selection" });
    } else {
      setMode("idle");
      setSelectedElement(null);
      setSelectedPanelId(null);
      enablePendingRef.current = false;
      pendingAutoSaveRef.current = false;
      pendingReselectSelectorRef.current = null;
      setSourceMappingStatus("ready");
      setSourceMappingError(null);
      sendToIframe({ type: "visual-edit:disable-selection" });
    }
  }, [active, sendToIframe]);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    const handleLoad = () => {
      setBridgeReady(false);
      if (active) {
        enablePendingRef.current = true;
        sendToIframe({ type: "visual-edit:enable-selection" });
      }
    };
    iframe.addEventListener("load", handleLoad);
    return () => iframe.removeEventListener("load", handleLoad);
  }, [active, iframeRef, sendToIframe]);

  return { sendToIframe, reloadPreviewIframe };
}
