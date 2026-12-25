import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { GoogleOAuthProvider } from "@react-oauth/google";
import "./index.css";
import "./modalScrollbars.css";
import "./dateFields.css";
import "./searchFocus.css";
import "./tableScrollHints.css";
import App from "./App.jsx";
import "../setupAxios";
import { LanguageProvider } from "./i18n/LanguageContext";
import { initializeWebSession } from "./utils/webSession";
import { initializeDateFields } from "./utils/dateFields";
import { initializeInputModality } from "./utils/inputModality";
import { initializeTableScrollHints } from "./utils/tableScrollHints";
import FestivalFavicon from "./Component/common/FestivalFavicon";

initializeWebSession();
initializeInputModality();
initializeDateFields();
initializeTableScrollHints();

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";
const app = (
  <BrowserRouter
    future={{
      v7_startTransition: true,
      v7_relativeSplatPath: true,
    }}
  >
    <LanguageProvider>
      <FestivalFavicon />
      <App />
    </LanguageProvider>
  </BrowserRouter>
);

createRoot(document.getElementById("root")).render(
  GOOGLE_CLIENT_ID ? (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>{app}</GoogleOAuthProvider>
  ) : (
    app
  ),
);
