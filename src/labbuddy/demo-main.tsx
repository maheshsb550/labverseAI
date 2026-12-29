import React from "react";
import { createRoot } from "react-dom/client";
import { LabBuddyDemoApp } from "./demo/LabBuddyDemoApp";
import "./demo/demo.css";

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <React.StrictMode>
      <LabBuddyDemoApp />
    </React.StrictMode>
  );
}
