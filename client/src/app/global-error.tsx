"use client";

import { useEffect, type CSSProperties } from "react";
import Link from "next/link";

// Global boundary: replaces the root layout, so it renders its own document and
// cannot rely on globals.css. Colors mirror the KrishiHaat cream/forest theme.
const bodyStyle: CSSProperties = {
  minHeight: "100vh",
  margin: 0,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  padding: "2rem 1rem",
  background: "#FAF9F6",
  color: "#1F2937",
  fontFamily:
    "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  textAlign: "center",
  boxSizing: "border-box",
};

const cardStyle: CSSProperties = {
  width: "100%",
  maxWidth: "32rem",
  padding: "1.75rem",
  borderRadius: "1.5rem",
  border: "1px solid #DEE5DC",
  background: "#FFFFFF",
  boxShadow: "0 1px 2px rgb(0 0 0 / 0.04)",
};

const primaryButtonStyle: CSSProperties = {
  minHeight: "3rem",
  padding: "0 1.5rem",
  borderRadius: "9999px",
  border: "none",
  background: "#166534",
  color: "#FFFFFF",
  font: "inherit",
  fontSize: "0.875rem",
  fontWeight: 500,
  cursor: "pointer",
};

const secondaryLinkStyle: CSSProperties = {
  minHeight: "3rem",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "0 1.5rem",
  borderRadius: "9999px",
  border: "1px solid rgba(22, 101, 52, 0.3)",
  color: "#166534",
  fontSize: "0.875rem",
  fontWeight: 500,
  textDecoration: "none",
};

const actionsStyle: CSSProperties = {
  display: "flex",
  flexWrap: "wrap",
  gap: "0.75rem",
  justifyContent: "center",
};

// Errors thrown in the root layout: self-contained HTML document, no site
// chrome, no error message or stack trace shown to the user.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <head>
        <title>Something went wrong | KrishiHaat</title>
        <meta name="robots" content="noindex" />
      </head>
      <body style={bodyStyle}>
        <main role="alert" aria-labelledby="global-error-title" style={cardStyle}>
          <p style={{ margin: 0, fontSize: "0.875rem", fontWeight: 600, color: "#166534" }}>
            KrishiHaat
          </p>
          <h1
            id="global-error-title"
            style={{ margin: "1rem 0 0", fontSize: "1.75rem", lineHeight: 1.2, color: "#166534" }}
          >
            Something went wrong
          </h1>
          <p style={{ margin: "1rem auto 0", maxWidth: "28rem", fontSize: "0.9375rem", lineHeight: 1.6, color: "#4B5563" }}>
            We hit an unexpected problem while loading KrishiHaat. Please try
            again, or go back to the home page and continue browsing.
          </p>
          <div style={{ ...actionsStyle, marginTop: "1.5rem" }}>
            <button type="button" style={primaryButtonStyle} onClick={() => retry()}>
              Try again
            </button>
            <Link href="/" style={secondaryLinkStyle}>
              Back to Home
            </Link>
          </div>
        </main>
      </body>
    </html>
  );
}
