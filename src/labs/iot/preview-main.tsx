import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { IoTLab } from "./index";

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <IoTLab
        mode="guided"
        onLabStateChange={(state) => {
          (window as unknown as { __IOT_LAB_STATE__?: Record<string, unknown> }).__IOT_LAB_STATE__ =
            state;
        }}
      />
    </StrictMode>
  );
}
