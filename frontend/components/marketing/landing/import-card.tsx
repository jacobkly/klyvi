"use client";

import Link from "next/link";
import * as React from "react";

import { ImportFlow } from "@/components/imports/import-flow";
import { cn } from "@/lib/utils";

import { MAIN_HREF } from "./copy";

/** The app's own import step. It opens and reads a file name here, and the
 *  upload waits for an account. */
export function ImportCard({ className }: { className?: string }) {
  const [asked, setAsked] = React.useState(false);
  return (
    <div className={cn("rounded-lg border bg-card p-4 sm:p-6", className)}>
      <ImportFlow onStart={() => setAsked(true)} />
      <p role="status" className="mt-4 min-h-10 text-sm text-muted-foreground">
        {asked ? (
          <>
            Your file has not left this page.{" "}
            <Link href={MAIN_HREF} className="text-foreground underline underline-offset-4">
              Make an account
            </Link>{" "}
            and import it there.
          </>
        ) : (
          "The import runs once you have an account. Nothing is uploaded from this page."
        )}
      </p>
    </div>
  );
}
