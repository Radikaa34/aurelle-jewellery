"use client";

import { ArrowRight } from "lucide-react";

export const ENQUIRE_EVENT = "aurelle:enquire";

/** Opens the enquiry dialog with a pre-selected subject. */
export default function EnquireButton({
  subject,
  children,
  className = "",
}: {
  subject: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`cta group ${className}`}
      onClick={() => window.dispatchEvent(new CustomEvent(ENQUIRE_EVENT, { detail: subject }))}
    >
      <span>{children}</span>
      <ArrowRight aria-hidden size={16} strokeWidth={1.25} className="transition-transform duration-500 group-hover:translate-x-1.5" />
    </button>
  );
}
