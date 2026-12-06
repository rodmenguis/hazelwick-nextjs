"use client";

import { useState } from "react";
import { post, saveSession } from "@/lib/client";

export function ResetButton() {
  const [state, setState] = useState<"idle" | "busy" | "done" | "error">("idle");
  async function reset() {
    setState("busy");
    try {
      await post("/demo/reset");
      saveSession(null);
      setState("done");
      window.setTimeout(() => setState("idle"), 2400);
    } catch {
      setState("error");
    }
  }
  return (
    <button className="link-btn" onClick={reset} disabled={state === "busy"}>
      {state === "busy" ? "Resetting..." : state === "done" ? "Demo data restored" : state === "error" ? "Could not reset. Try again" : "Reset demo data"}
    </button>
  );
}
