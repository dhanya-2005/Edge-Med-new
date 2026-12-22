import { useState } from "react";
import Login from "./login.jsx";
import Workspace from "./edgemed/Workspace.jsx";
import "./App.css";

export default function App() {
  const [displayName, setDisplayName] = useState(null);

  function changeSession(name) {
    // A previous session's Results route must never become a new user's start page.
    history.replaceState(null, "", name === null ? location.pathname : "#home");
    setDisplayName(name);
  }

  if (displayName === null) return <Login onLogin={changeSession} />;
  return <Workspace displayName={displayName} onSignOut={() => changeSession(null)} />;
}
