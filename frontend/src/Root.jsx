
import { useEffect, useState } from "react";
import App from "./App.jsx";
import PasswordRecovery from "./components/PasswordRecovery.jsx";

function resetToken() {
  const match = window.location.hash.match(
    /^#reset-password=([A-Za-z0-9_-]{40,128})$/
  );
  return match ? match[1] : "";
}

export default function Root() {
  const [token, setToken] = useState(resetToken);

  useEffect(() => {
    const capture = () => {
      const next = resetToken();

      if (next) {
        setToken(next);
        window.history.replaceState(
          null,
          "",
          window.location.pathname + window.location.search
        );
      }
    };

    capture();
    window.addEventListener("hashchange", capture);

    return () => window.removeEventListener("hashchange", capture);
  }, []);

  if (token) {
    return (
      <PasswordRecovery
        token={token}
        onBack={() => {
          window.history.replaceState(null, "", "#/login");
          setToken("");
        }}
      />
    );
  }

  return <App />;
}
