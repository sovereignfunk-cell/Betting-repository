import { shareInstructions, sharePassword, snapSafeShareUrl } from "../lib/share";

/** Minimal QR via public API — fine for share screenshots. */
function qrUrl(text: string): string {
  const q = encodeURIComponent(text);
  return `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${q}`;
}

export function ShareCard() {
  const url = snapSafeShareUrl();
  const password = sharePassword();
  const tips = shareInstructions(url);
  const host = url.replace(/^https?:\/\//, "");

  return (
    <section className="panel share-card">
      <header className="panel-head">
        <div>
          <h2>Share with a friend</h2>
          <p>
            Snapchat blocks tunnel links. Use the Netlify link below (or Snap the QR as a
            photo).
          </p>
        </div>
      </header>

      <p className="field-label">Snapchat-safe link</p>
      <a className="share-link" href={url} target="_blank" rel="noreferrer">
        {host}
      </a>
      <p className="muted tiny" style={{ marginTop: "0.35rem" }}>
        Password if asked: <strong>{password}</strong>
      </p>

      <div className="share-qr-wrap">
        <img
          className="share-qr"
          src={qrUrl(url)}
          width={220}
          height={220}
          alt="QR code for ForgeTDEE share link"
        />
        <p className="muted tiny">Screenshot this QR → send as a Snap photo</p>
      </div>

      <ul className="stack-notes">
        {tips.map((t) => (
          <li key={t.slice(0, 40)} className="muted tiny">
            {t}
          </li>
        ))}
      </ul>

      <button
        type="button"
        className="btn primary"
        onClick={async () => {
          const text = `${url}\nPassword: ${password}`;
          try {
            await navigator.clipboard.writeText(text);
          } catch {
            // ignore
          }
        }}
      >
        Copy link + password
      </button>
    </section>
  );
}
