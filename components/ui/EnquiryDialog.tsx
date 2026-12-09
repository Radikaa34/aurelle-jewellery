"use client";

import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { site } from "@/data/site";
import { ENQUIRE_EVENT } from "./EnquireButton";

/**
 * A native <dialog> (focus trap and Escape come for free). With no backend, the
 * form hands the message to the visitor's own mail app; swap `submit` for an API
 * call when a CRM is available.
 */
export default function EnquiryDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [subject, setSubject] = useState("A private viewing");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const open = (e: Event) => {
      setSubject((e as CustomEvent<string>).detail);
      setSent(false);
      dialog.current?.showModal();
    };
    window.addEventListener(ENQUIRE_EVENT, open);
    return () => window.removeEventListener(ENQUIRE_EVENT, open);
  }, []);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const body = `${data.get("message") || ""}\n\n${data.get("name")}\n${data.get("email")}`;
    window.location.href = `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="enquiry-title"
      className="enquiry"
      onClick={(e) => e.target === dialog.current && dialog.current.close()}
    >
      <div className="relative p-8 md:p-12">
        <button type="button" aria-label="Close" className="absolute right-5 top-5 p-2" onClick={() => dialog.current?.close()}>
          <X size={20} strokeWidth={1.25} />
        </button>
        <p className="eyebrow text-champagne-deep">{subject}</p>
        <h2 id="enquiry-title" className="mt-3 font-display text-4xl font-light">
          Speak with the atelier
        </h2>
        <form onSubmit={submit} className="mt-8 grid gap-6">
          <label className="field">
            <span className="eyebrow">Name</span>
            <input name="name" required autoComplete="name" />
          </label>
          <label className="field">
            <span className="eyebrow">Email</span>
            <input name="email" type="email" required autoComplete="email" />
          </label>
          <label className="field">
            <span className="eyebrow">Message</span>
            <textarea name="message" rows={3} />
          </label>
          <button type="submit" className="cta justify-self-start">
            Compose email
          </button>
          <p role="status" className="text-xs leading-6 opacity-70">
            {sent
              ? `Your email app should now be open. If it is not, write to ${site.email}.`
              : "This opens a prepared message in your own email app."}
          </p>
        </form>
      </div>
    </dialog>
  );
}
