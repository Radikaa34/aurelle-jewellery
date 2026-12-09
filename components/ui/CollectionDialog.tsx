"use client";

import { ArrowLeft, X } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { collections } from "@/data/collections";
import { formatPrice, products, type Product } from "@/data/products";
import { site } from "@/data/site";
import { COLLECTION_EVENT } from "./ViewCollectionButton";

/**
 * Collection pop-up with two views: the pieces, then an order form.
 * There is no payment or backend: the order is prepared as an email. Replace
 * `placeOrder` with a call to your checkout or order API when one exists.
 */
export default function CollectionDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [collectionId, setCollectionId] = useState(collections[0].id);
  const [product, setProduct] = useState<Product | null>(null);
  const [sent, setSent] = useState(false);

  const collection = collections.find((c) => c.id === collectionId) ?? collections[0];

  useEffect(() => {
    const open = (e: Event) => {
      setCollectionId((e as CustomEvent<string>).detail);
      setProduct(null);
      setSent(false);
      dialog.current?.showModal();
      document.documentElement.style.overflow = "hidden";
    };
    window.addEventListener(COLLECTION_EVENT, open);
    return () => window.removeEventListener(COLLECTION_EVENT, open);
  }, []);

  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [collectionId, product]);

  const close = () => dialog.current?.close();

  const placeOrder = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const lines = [
      `Piece: ${product!.name} (${product!.id})`,
      `Details: ${product!.details}, ${product!.metal}`,
      `Listed price: ${formatPrice(product!.price)}`,
      data.get("size") ? `Ring size: ${data.get("size")}` : "",
      "",
      `Name: ${data.get("name")}`,
      `Phone: ${data.get("phone")}`,
      `Email: ${data.get("email")}`,
      `Delivery address: ${data.get("address")}`,
      data.get("note") ? `Note: ${data.get("note")}` : "",
    ];
    const subject = `Order request: ${product!.name}`;
    window.location.href = `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
    setSent(true);
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="collection-title"
      className="catalogue"
      onClose={() => (document.documentElement.style.overflow = "")}
      onClick={(e) => e.target === dialog.current && close()}
    >
      <div className="flex h-full flex-col">
        <header className="shrink-0 border-b border-charcoal/10 px-5 pb-4 pt-5 md:px-10 lg:flex lg:items-end lg:gap-14">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="eyebrow text-champagne-deep">The collections</p>
              <h2 id="collection-title" className="mt-1 font-display text-4xl font-light md:text-5xl">
                {collection.name}
              </h2>
            </div>
            <button type="button" aria-label="Close" className="-mr-2 p-2 lg:absolute lg:right-6 lg:top-4" onClick={close}>
              <X size={22} strokeWidth={1.25} />
            </button>
          </div>
          <nav aria-label="Choose a collection" className="mt-4 flex gap-6 overflow-x-auto pb-1 md:gap-9 lg:mt-0">
            {collections.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-current={c.id === collectionId ? "true" : undefined}
                className="eyebrow shrink-0 border-b border-transparent pb-1 opacity-55 transition-opacity hover:opacity-100 aria-[current]:border-champagne-deep aria-[current]:opacity-100"
                onClick={() => {
                  setCollectionId(c.id);
                  setProduct(null);
                }}
              >
                {c.name}
              </button>
            ))}
          </nav>
        </header>

        <div ref={body} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-6 md:px-10 md:py-6">
          {!product ? (
            <>
              <ul className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                {(products[collection.id] ?? []).map((p) => (
                  <li key={p.id} className="group flex flex-col">
                    <div className="relative aspect-square overflow-hidden bg-champagne-pale">
                      <Image
                        src={p.image}
                        alt={`${p.name}, ${p.metal}`}
                        fill
                        sizes="(min-width: 1024px) 26rem, (min-width: 640px) 50vw, 100vw"
                        className="object-cover transition-[scale] duration-[1400ms] ease-out group-hover:scale-105"
                      />
                    </div>
                    <h3 className="mt-4 font-display text-3xl font-light leading-tight">{p.name}</h3>
                    <p className="body mt-2">{p.description}</p>
                    <p className="eyebrow mt-3 opacity-60">
                      {p.details}
                      <br />
                      {p.metal}
                    </p>
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-4 pt-5">
                      <p className="font-display text-2xl lining-nums">{formatPrice(p.price)}</p>
                      <button
                        type="button"
                        className="cta cta-small"
                        onClick={() => {
                          setProduct(p);
                          setSent(false);
                        }}
                      >
                        Order now<span className="sr-only">: {p.name}</span>
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="mt-10 text-center text-xs opacity-60">
                Prices are indicative. Final price and availability are confirmed before any payment.
              </p>
            </>
          ) : (
            <div className="mx-auto max-w-4xl">
              <button type="button" className="eyebrow inline-flex items-center gap-2" onClick={() => setProduct(null)}>
                <ArrowLeft aria-hidden size={14} strokeWidth={1.25} /> Back to {collection.name.toLowerCase()}
              </button>
              <div className="mt-6 grid gap-10 md:grid-cols-2">
                <div>
                  <div className="relative mx-auto aspect-square max-w-sm overflow-hidden bg-champagne-pale md:max-w-none">
                    <Image src={product.image} alt={`${product.name}, ${product.metal}`} fill sizes="28rem" className="object-cover" />
                  </div>
                  <h3 className="mt-5 font-display text-3xl font-light">{product.name}</h3>
                  <p className="eyebrow mt-2 opacity-60">
                    {product.details} · {product.metal}
                  </p>
                  <p className="mt-3 font-display text-3xl lining-nums">{formatPrice(product.price)}</p>
                </div>

                <form key={product.id} onSubmit={placeOrder} className="grid content-start gap-5">
                  <label className="field">
                    <span className="eyebrow">Name</span>
                    <input name="name" required autoComplete="name" />
                  </label>
                  <label className="field">
                    <span className="eyebrow">Phone</span>
                    <input name="phone" type="tel" required autoComplete="tel" />
                  </label>
                  <label className="field">
                    <span className="eyebrow">Email</span>
                    <input name="email" type="email" required autoComplete="email" />
                  </label>
                  <label className="field">
                    <span className="eyebrow">Delivery address</span>
                    <textarea name="address" rows={2} required autoComplete="street-address" />
                  </label>
                  {collection.id === "rings" && (
                    <label className="field">
                      <span className="eyebrow">Ring size (if known)</span>
                      <input name="size" />
                    </label>
                  )}
                  <label className="field">
                    <span className="eyebrow">Note (optional)</span>
                    <input name="note" />
                  </label>
                  <button type="submit" className="cta justify-center">
                    Send order request
                  </button>
                  <p role="status" className="text-xs leading-6 opacity-70">
                    {sent
                      ? `Your email app should now be open. Press send to complete your request. If nothing opened, write to ${site.email}.`
                      : "This prepares your order as an email for you to send. No payment is taken here."}
                  </p>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
}
