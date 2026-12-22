import { localDemo } from "./mode.js";
import { useState } from "react";
import Login from "./login.jsx";
import Workspace from "./edgemed/Workspace.jsx";
import "./App.css";

export default function App() {
  const [displayName, setDisplayName] = useState(null);
  const [error, setError] = useState("");

  function enter(name) {
    history.replaceState(null, "", "#home");
    setDisplayName(name);
  }

  async function signOut() {
    if (!localDemo) {
      try {
        const response = await fetch("/api/session", {
          method: "DELETE", redirect: "error", signal: AbortSignal.timeout(10000),
        });
        if (!response.ok) throw new Error();
      } catch {
        setError("Could not end the session. Reconnect and try signing out again.");
        return;
      }
    }
    setError("");
    history.replaceState(null, "", location.pathname);
    setDisplayName(null);
  }

  if (displayName === null) return <Login onLogin={enter} />;
  return <>
    {error && <p className="logout-error" role="alert">{error}</p>}
    <Workspace displayName={displayName} onSignOut={signOut} />
  </>;
}
