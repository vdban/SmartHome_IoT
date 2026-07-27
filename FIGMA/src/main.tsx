
  import { createRoot } from "react-dom/client";
  import { Amplify } from "aws-amplify";
  import awsconfig from "./aws-exports";
  import App from "./app/App.tsx";

  Amplify.configure(awsconfig);
  import "./styles/index.css";

  createRoot(document.getElementById("root")!).render(<App />);
  