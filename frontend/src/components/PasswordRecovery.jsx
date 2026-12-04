import { useState } from "react";
import { passwordRequest } from "../api/dairyApi.js";

export default function PasswordRecovery({ token = "", onBack }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [finished, setFinished] = useState(false);
  const inputClass = "w-full border border-gray-300 rounded-xl px-4 py-3 mt-2 mb-5 text-gray-800 outline-none focus:ring-2 focus:ring-green-400";

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setError("");
    if (token && password !== confirm) {
      setError("The passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const result = await passwordRequest(token ? "reset" : "forgot", token
        ? { token, password, confirm_password: confirm }
        : { email: email.trim() });
      setMessage(result.message);
      setPassword("");
      setConfirm("");
      setFinished(true);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-100 via-white to-emerald-200 px-4 py-10">
    <section className="df-login w-full max-w-md bg-white rounded-3xl shadow-xl p-8 border border-green-100">
      <h1 className="text-3xl font-bold text-green-800 text-center">DairyFlow</h1>
      <h2 className="text-xl font-semibold text-gray-800 mt-7">{token ? "Set a new password" : "Forgot password?"}</h2>
      <p className="text-gray-500 mt-2 mb-6">{token ? "Choose a password with 12–128 characters. All existing sessions will be signed out." : "Enter your admin email. We will email you a link to reset your password."}</p>
      {!finished && <form onSubmit={submit}>
        <fieldset disabled={busy}>
          {token ? <>
            <label className="block text-gray-700 font-semibold">New password
              <input className={inputClass} type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={password} onChange={e => setPassword(e.target.value)} />
            </label>
            <label className="block text-gray-700 font-semibold">Confirm new password
              <input className={inputClass} type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={confirm} onChange={e => setConfirm(e.target.value)} />
            </label>
          </> : <label className="block text-gray-700 font-semibold">Admin email
            <input className={inputClass} type="email" autoComplete="email" maxLength={254} required value={email} onChange={e => setEmail(e.target.value)} />
          </label>}
          <button className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white rounded-xl py-3 font-semibold" type="submit">{busy ? "Please wait…" : token ? "Save new password" : "Send reset link"}</button>
        </fieldset>
      </form>}
      {error && <p role="alert" className="text-red-700 mt-4">{error}</p>}
      {message && <p role="status" className="text-green-800 mt-4">{message}</p>}
      <button type="button" disabled={busy} onClick={onBack} className="w-full mt-6 text-green-800 underline">Back to sign in</button>
      {!token && <p className="text-sm text-gray-500 mt-5">Links expire after 15 minutes. Please wait at least one minute before requesting another link.</p>}
    </section>
  </div>;
}
