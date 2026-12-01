import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { CardPrototypeBar, cardPrototypeRequested } from "./components/CardPrototype"; // PROTOTYPE: remove
import { saveLibraryLayout } from "./lib/store"; // PROTOTYPE: remove
import "./index.css";

// PROTOTYPE: open on the grid when ?card= is in the URL. Dev only.
const prototype = import.meta.env.DEV && cardPrototypeRequested();
if (prototype) saveLibraryLayout("grid");

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
    {prototype ? <CardPrototypeBar /> : null}
  </StrictMode>,
);
