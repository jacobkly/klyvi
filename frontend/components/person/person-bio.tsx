"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";

/** About as much as four lines hold, for the first paint. The real check
 *  measures the text once it is on the page. */
const FOUR_LINES = 180;

/** A bio cut to four lines, with Read more only when there is more. While it
 *  is cut its paragraphs run together, or the cut can land on a blank line and
 *  leave the dots alone on it. */
export function PersonBio({ name, text }: { name: string; text: string }) {
  const ref = React.useRef<HTMLParagraphElement>(null);
  const id = React.useId();
  const [open, setOpen] = React.useState(false);
  const [cut, setCut] = React.useState(text.length > FOUR_LINES);

  React.useEffect(() => {
    const el = ref.current;
    if (!el || open || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setCut(el.scrollHeight > el.clientHeight + 1));
    ro.observe(el);
    return () => ro.disconnect();
  }, [open]);

  return (
    <section aria-label={`About ${name}`}>
      <p
        ref={ref}
        id={id}
        className={
          open
            ? "max-w-[65ch] text-sm leading-relaxed whitespace-pre-line text-foreground/90"
            : "line-clamp-4 max-w-[65ch] text-sm leading-relaxed text-foreground/90"
        }
      >
        {open ? text : text.replace(/\s*\n\s*/g, " ")}
      </p>
      {cut ? (
        <Button
          variant="link"
          size="xs"
          className="hit-44 relative mt-1 px-0"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? "Read less" : "Read more"}
        </Button>
      ) : null}
    </section>
  );
}
