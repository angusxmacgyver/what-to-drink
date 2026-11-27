import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { WheelPrototypeRoot } from "./components/WheelPrototype"; // PROTOTYPE
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <WheelPrototypeRoot>
      <App />
    </WheelPrototypeRoot>
  </StrictMode>,
);
