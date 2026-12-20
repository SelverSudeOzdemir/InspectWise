import { createRoot } from "react-dom/client";
import { App } from "./App";
import { Research } from "./Research";
createRoot(document.getElementById("root")!).render(
  location.pathname === "/v2" ? <Research /> : <App />,
);
