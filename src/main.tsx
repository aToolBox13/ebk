import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";

import { getRouter } from "./router";
import "./styles.css";
import { Capacitor } from "@capacitor/core";
import { Keyboard } from "@capacitor/keyboard";

if (Capacitor.getPlatform() === "ios") {
  Keyboard.setAccessoryBarVisible({ isVisible: false }).catch(() => {});
}

const router = getRouter();

const container = document.getElementById("root");
if (!container) throw new Error("#root element not found");

createRoot(container).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
