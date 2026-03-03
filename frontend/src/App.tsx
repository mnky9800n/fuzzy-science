import { useState, useEffect } from "react";
import Layout from "./components/Layout";

function App() {
  const [backendStatus, setBackendStatus] = useState<"loading" | "connected" | "error">("loading");

  useEffect(() => {
    fetch("/api/v1/artifacts")
      .then((res) => {
        if (res.ok) setBackendStatus("connected");
        else setBackendStatus("error");
      })
      .catch(() => setBackendStatus("error"));
  }, []);

  return <Layout backendStatus={backendStatus} />;
}

export default App;
