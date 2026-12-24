"use client";

import * as React from "react";
import { Radio } from "@base-ui/react/radio";
import { Check } from "lucide-react";

import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { usePref, type Prefs } from "@/lib/local-prefs";
import { cn } from "@/lib/utils";

import { FieldStack, PrefsFooter, SectionHeading, SettingRow } from "./section";

type Accent = Prefs["themeAccent"];

const ACCENTS: { id: Accent; label: string; swatch: string }[] = [
  { id: "violet", label: "Violet", swatch: "bg-theme-violet" },
  { id: "blue", label: "Blue", swatch: "bg-theme-blue" },
  { id: "green", label: "Green", swatch: "bg-theme-green" },
  { id: "orange", label: "Orange", swatch: "bg-theme-orange" },
  { id: "pink", label: "Pink", swatch: "bg-theme-pink" },
  { id: "red", label: "Red", swatch: "bg-theme-red" },
];

const TEXT_SIZES: { id: Prefs["textSize"]; label: string; hint: string }[] = [
  { id: "compact", label: "Compact", hint: "15 px" },
  { id: "default", label: "Default", hint: "16 px" },
  { id: "large", label: "Large", hint: "18 px" },
];

/** What Reset to defaults puts back on this pane. */
const APPEARANCE_KEYS = [
  "themeMode",
  "themeAccent",
  "textSize",
  "reduceMotion",
] as const satisfies readonly (keyof Prefs)[];

const MODES: { id: Prefs["themeMode"]; label: string }[] = [
  { id: "dark", label: "Dark" },
  { id: "light", label: "Light" },
];

/**
 * A small picture of the app in one mode with the chosen accent: a nav row,
 * a card with a poster, lines of text and a button. The `dark` or `light`
 * class scopes the base tokens and `data-accent` the accent's, so the light
 * one shows light even inside the dark app. Nothing in it uses a `dark:`
 * variant, which would follow the page instead.
 */
function ModePreview({ mode, accent }: { mode: Prefs["themeMode"]; accent: Accent }) {
  return (
    <span
      aria-hidden="true"
      data-accent={accent}
      className={cn(mode, "flex h-28 flex-col gap-2 overflow-hidden rounded-art bg-background p-2")}
    >
      <span className="flex items-center gap-1">
        <span className="h-1.5 w-4 rounded-full bg-primary" />
        <span className="h-1.5 w-3 rounded-full bg-muted-foreground/50" />
        <span className="h-1.5 w-3 rounded-full bg-muted-foreground/50" />
      </span>
      <span className="flex flex-1 gap-2 rounded-art bg-card p-2 ring-1 ring-foreground/10">
        <span className="w-7 shrink-0 rounded-art bg-tint-amber/40" />
        <span className="flex flex-1 flex-col gap-1">
          <span className="h-1 w-4/5 rounded-full bg-foreground/70" />
          <span className="h-1 w-3/5 rounded-full bg-muted-foreground/40" />
          <span className="h-1 w-2/5 rounded-full bg-muted-foreground/40" />
          <span className="mt-auto h-3 w-11 rounded-full bg-primary" />
        </span>
      </span>
    </span>
  );
}

export function AppearanceSection() {
  const [mode, setMode] = usePref("themeMode");
  const [accent, setAccent] = usePref("themeAccent");
  const [textSize, setTextSize] = usePref("textSize");
  const [reduceMotion, setReduceMotion] = usePref("reduceMotion");

  const modeId = React.useId();
  const accentId = React.useId();
  const accentLabel = ACCENTS.find((a) => a.id === accent)?.label ?? ACCENTS[0].label;

  return (
    <section>
      <SectionHeading>Appearance</SectionHeading>
      <FieldStack className="max-w-[560px]">
        <div>
          <p id={modeId} className="text-sm font-medium text-foreground">
            Mode
          </p>
          {/* Two cards, each a picture of the app in that mode. They follow
              the accent below, so the pair shows the whole theme. */}
          <RadioGroup
            aria-labelledby={modeId}
            value={mode}
            onValueChange={(v) => {
              const next = MODES.find((m) => m.id === v);
              if (next) setMode(next.id);
            }}
            className="mt-3 grid-cols-2"
          >
            {MODES.map((m) => (
              <Radio.Root
                key={m.id}
                value={m.id}
                className={cn(
                  "flex cursor-pointer flex-col gap-2 rounded-lg border p-2 outline-hidden transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/30",
                  "data-checked:outline-2 data-checked:outline-offset-2 data-checked:outline-solid data-checked:outline-violet-text"
                )}
              >
                <ModePreview mode={m.id} accent={accent} />
                <span className="flex items-center justify-between px-1 pb-1 text-sm font-medium text-foreground">
                  {m.label}
                  <Radio.Indicator>
                    <Check aria-hidden="true" className="size-4 text-violet-text" />
                  </Radio.Indicator>
                </span>
              </Radio.Root>
            ))}
          </RadioGroup>
        </div>

        <div>
          <p id={accentId} className="text-sm font-medium text-foreground">
            Accent
          </p>
          {/* 32px circles 12px apart, so their 44px touch areas meet
              without overlapping. */}
          <RadioGroup
            aria-labelledby={accentId}
            value={accent}
            onValueChange={(v) => {
              const next = ACCENTS.find((a) => a.id === v);
              if (next) setAccent(next.id);
            }}
            className="mt-3 flex flex-wrap gap-3"
          >
            {ACCENTS.map((a) => (
              <Radio.Root
                key={a.id}
                value={a.id}
                aria-label={a.label}
                className={cn(
                  "hit-44 relative size-8 cursor-pointer rounded-full outline-hidden transition-shadow focus-visible:ring-3 focus-visible:ring-ring/30",
                  "data-checked:ring-2 data-checked:ring-foreground data-checked:ring-offset-2 data-checked:ring-offset-background",
                  a.swatch
                )}
              >
                <Radio.Indicator className="absolute inset-0 flex items-center justify-center">
                  {/* primary-foreground is near-white in both themes, which is
                      what a light glyph on a mid-tone swatch needs. */}
                  <Check
                    aria-hidden="true"
                    strokeWidth={2}
                    className="size-4 text-primary-foreground"
                  />
                </Radio.Indicator>
              </Radio.Root>
            ))}
          </RadioGroup>
          {/* The name, so the choice is not told by color alone. */}
          <p className="mt-3 text-xs text-muted-foreground">{accentLabel}</p>
        </div>

        <div>
          <p className="text-sm font-medium text-foreground">Text size</p>
          <RadioGroup
            value={textSize}
            onValueChange={(v) => setTextSize(v as Prefs["textSize"])}
            className="mt-3 flex flex-col gap-2"
          >
            {TEXT_SIZES.map((s) => (
              <Label
                key={s.id}
                // Base UI stamps a bare data-checked, not data-state.
                className="flex cursor-pointer items-center gap-3 rounded-lg p-3 ring-1 ring-foreground/10 has-data-checked:ring-violet-text/50"
              >
                <RadioGroupItem value={s.id} />
                <span className="text-sm text-foreground">{s.label}</span>
                <span className="ml-auto font-mono text-xs text-muted-foreground">
                  {s.hint}
                </span>
              </Label>
            ))}
          </RadioGroup>
        </div>

        <SettingRow
          title="Reduce motion"
          description="Turns off transitions and animations. Your system setting is already honored."
        >
          <Switch
            checked={reduceMotion}
            onCheckedChange={setReduceMotion}
            aria-label="Reduce motion"
          />
        </SettingRow>

        <PrefsFooter
          keys={APPEARANCE_KEYS}
          done="Appearance is back to its defaults"
        />
      </FieldStack>
    </section>
  );
}
