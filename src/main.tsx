import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import "./prototype/shared.css";
import "./prototype/direction-1.css";
import "./prototype/direction-2.css";
import "./prototype/direction-3.css";
import "./prototype/direction-4.css";
import "./prototype/direction-5.css";
import "./prototype/type.css";
import "./prototype/characteristics.css";
import "./prototype/controls.css";
import "./prototype/spacing.css";
import "./prototype/switcher.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
