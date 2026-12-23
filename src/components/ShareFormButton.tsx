"use client";

import { useState } from "react";

const SHARE_URL = "https://yft-management-form.vercel.app/";

export default function ShareFormButton() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(SHARE_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const input = document.createElement("input");
      input.value = SHARE_URL;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      input.remove();
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `Please fill out the Yathartha Yantra Udyog Supplier Registration Form:\n${SHARE_URL}`
  )}`;

  const mailHref = `mailto:?subject=${encodeURIComponent(
    "Supplier Registration Form — Yathartha Yantra Udyog"
  )}&body=${encodeURIComponent(
    `Dear Supplier,\n\nPlease complete your registration using the link below:\n${SHARE_URL}\n\nRegards,\nYathartha Yantra Udyog`
  )}`;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="nav-share-btn"
      >
        <svg
          viewBox="0 0 24 24"
          width="15"
          height="15"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="18" cy="5" r="3" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="19" r="3" />
          <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
          <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
        </svg>
        <span>Share Form</span>
      </button>

      {open && (
        <div
          className="srf-modal-backdrop"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-modal-title"
        >
          <div className="share-modal" onClick={(e) => e.stopPropagation()}>
            <div className="srf-modal-head">
              <div>
                <h3 id="share-modal-title">Share Supplier Registration Form</h3>
                <p>Send this link directly to suppliers</p>
              </div>
              <button
                type="button"
                className="srf-modal-close"
                onClick={() => setOpen(false)}
                aria-label="Close"
              >
                &times;
              </button>
            </div>

            <div className="share-modal-body">
              <label htmlFor="shareFormLink" className="share-label">
                Form Link
              </label>
              <div className="share-link-row">
                <input
                  id="shareFormLink"
                  type="text"
                  readOnly
                  value={SHARE_URL}
                  className="srf-input share-input"
                  onFocus={(e) => e.target.select()}
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className={`share-copy-btn${copied ? " is-copied" : ""}`}
                >
                  {copied ? "Copied!" : "Copy Link"}
                </button>
              </div>

              <div className="share-quick-row">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="share-chip share-chip-wa"
                >
                  Share on WhatsApp
                </a>
                <a href={mailHref} className="share-chip share-chip-mail">
                  Share via Email
                </a>
                <a
                  href={SHARE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="share-chip"
                >
                  Open Form ↗
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
