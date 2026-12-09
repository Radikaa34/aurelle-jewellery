"use client";

import { ArrowRight } from "lucide-react";

export const COLLECTION_EVENT = "aurelle:collection";

/** Opens the pop-up for one collection. */
export default function ViewCollectionButton({ id, name }: { id: string; name: string }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      className="cta group"
      onClick={() => window.dispatchEvent(new CustomEvent(COLLECTION_EVENT, { detail: id }))}
    >
      <span>
        View collection<span className="sr-only">: {name}</span>
      </span>
      <ArrowRight aria-hidden size={16} strokeWidth={1.25} className="transition-transform duration-500 group-hover:translate-x-1.5" />
    </button>
  );
}
