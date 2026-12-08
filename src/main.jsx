import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./index.css";

const SERVICE_WORKER_PATH = "/sw.js";

const registerServiceWorker = () => {
  const isSupported = "serviceWorker" in navigator;
  if (!isSupported || !import.meta.env.PROD) return;

  window.addEventListener("load", () => {
    navigator.serviceWorker.register(SERVICE_WORKER_PATH);
  });
};

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

registerServiceWorker();
