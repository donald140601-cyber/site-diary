import { createRoot } from "react-dom/client";
import "./storage.js"; // window.storage 주입 (App.jsx 보다 먼저)
import "./index.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(<App />);
