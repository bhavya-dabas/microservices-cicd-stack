import { useState } from "react";

// Renders labelled fields and passes their values to onSubmit. Whatever
// onSubmit returns is shown as a success message, and an error it throws is
// shown as an error.
export default function Form({ title, fields, submitLabel, onSubmit }) {
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setMessage(null);
    try {
      const success = await onSubmit(Object.fromEntries(new FormData(form)));
      form.reset();
      if (success) setMessage({ type: "success", text: success });
    } catch (error) {
      setMessage({ type: "danger", text: error.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="narrow">
      <h1 className="h3 mb-4">{title}</h1>
      {fields.map(({ label, hint, ...input }) => (
        <div className="mb-3" key={input.name}>
          <label className="form-label" htmlFor={input.name}>
            {label}
          </label>
          <input className="form-control" id={input.name} required {...input} />
          {hint && <div className="form-text">{hint}</div>}
        </div>
      ))}
      {message && (
        <div className={`alert alert-${message.type}`} role="alert">
          {message.text}
        </div>
      )}
      <button className="btn btn-dark w-100" disabled={busy}>
        {submitLabel}
      </button>
    </form>
  );
}
