"use client";

  
export default function ScriptIniziale({ codice }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: codice }}
    />
  );
}
