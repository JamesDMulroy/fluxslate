import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles/globals.css";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { useWorkspaceStore } from "./store/workspaceSlice";
// Dev-only test affordance: exposes the workspace store for Playwright/browser QC
// (the editor is otherwise gated behind the Tauri folder picker). Stripped from
// production builds by the import.meta.env.DEV guard.
if (import.meta.env.DEV && typeof window !== "undefined") { (window as unknown as { __wsStore?: unknown }).__wsStore = useWorkspaceStore; }
// ErrorBoundary turns a React render crash into a graceful fallback instead of a white screen.
ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary name="root">
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
