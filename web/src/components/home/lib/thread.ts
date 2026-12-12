"use client";

import { site } from "../content";

/*
 * The two versions of the sample page as a screen reader reads them, piece by piece: "fixed" is PDFtoUA's version,
 * "original" the posted PDF's. Each piece names the parts of the page it belongs to, for the reading ring.
 */
export type Which = "original" | "fixed";
const pieces = { original: site.listen.pieces.original, fixed: site.listen.pieces.level };
export const piecesOf = (which: Which) => pieces[which];

/* The browser's own voice, for reading a version aloud. */
export const canSpeak = () => typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
export const voice = () => {
  const vs = window.speechSynthesis.getVoices();
  return vs.find((v) => v.lang === "en-GB" && v.localService) || vs.find((v) => v.lang === "en-GB") || vs.find((v) => v.lang.startsWith("en"));
};
/** Tells the island at the top of the screen what is being read (Island.tsx), or that reading stopped. */
export const tell = (d: { label: string; text: string } | null) => window.dispatchEvent(new CustomEvent("level:player", { detail: d }));
