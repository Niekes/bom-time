"use client";

import { useNetwork } from "ahooks";
import { cn } from "cn";
import { ClipboardCopy, Mic } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import { type Entry, useVoiceEntries } from "@/app/(shell)/voice-entries";
import { AppActions } from "@/components/app-actions";
import { AppButton } from "@/components/app-button";
import { AppGlass } from "@/components/app-glass";
import { usePlaying } from "@/features/music/hooks/use-playing";
import { usePlayingVideo } from "@/features/music/hooks/use-playing-video";
import { useCopyToClipboard } from "@/lib/hooks/use-copy-to-clipboard";
import { showToast } from "@/lib/toast";
import { matchVoiceCommand, parseVoiceCommand } from "@/lib/voice-command";

const SPEECH_LANGUAGE = { de: "de-DE", "pt-BR": "pt-BR" };

// The browser's speech recognition, as far as it is used here (TypeScript's DOM types lack it)
type Recognition = {
  lang: string;
  continuous: boolean;
  // onresult always brings the first alternative of the first result
  onresult: (event: { results: { 0: { 0: { transcript: string } } } }) => void;
  onerror: (event: { error: string }) => void;
  onend: () => void;
  start: () => void;
  stop: () => void;
  abort: () => void;
  addEventListener: (
    type: string,
    listener: (event: Partial<Event & { error: string }>) => void,
  ) => void;
};
type Speech = {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};
const speechRecognition = () =>
  (globalThis as Speech).SpeechRecognition ?? (globalThis as Speech).webkitSpeechRecognition;

// shortcut: a temporary diagnosis log of every recognition event, copied from the app; remove once the iPhone hears more than once
const log: string[] = [];
const note = (line: string) => {
  log.push(`${new Date().toISOString().slice(11, 23)} ${line}`);
};
const EVENTS = [
  "start",
  "audiostart",
  "soundstart",
  "speechstart",
  "speechend",
  "soundend",
  "audioend",
  "result",
  "nomatch",
  "error",
  "end",
];

/** A recognition whose every event goes to the log, each line starting with `prefix` */
const logged = (Recognition: new () => Recognition, prefix: string) => {
  const made = new Recognition();
  for (const type of EVENTS)
    made.addEventListener(type, (event) => {
      note(`${prefix}${type} ${event.error ?? ""}`);
    });
  return made;
};

/** Stops it, so it still hands over what was said, then aborts it: ended by us even when nothing was said, never by iOS (an abort after its end does nothing). */
const stopThenAbort = (recognition: Recognition) => {
  recognition.stop();
  setTimeout(() => {
    recognition.abort();
  }, 1500);
};

// Whether the browser has speech recognition never changes
const subscribeNever = () => () => undefined;

/** One listening at a time, handing the first sentence heard to `onHeard`; `stop` ends it with what was said so far. */
const useListening = (onHeard: (heard: string) => void) => {
  const t = useTranslations();
  const locale = useLocale();
  const [listening, setListening] = useState(false);
  const live = useRef<Recognition | null>(null);
  // A stopped one still handing over its sentence
  const ending = useRef<Recognition | null>(null);
  // The latest, so a sentence meets the entries loaded by then
  const heard = useRef(onHeard);
  useEffect(() => {
    heard.current = onHeard;
  });
  useEffect(
    () => () => {
      live.current?.abort();
    },
    [],
  );
  const listen = (Recognition: new () => Recognition) => {
    // Never two at once: an iOS mic dies easily
    ending.current?.abort();
    const n = String(log.length);
    note(`#${n} tap`);
    // A fresh one each time: iOS Safari's installed app hears nothing from a reused one
    const next = logged(Recognition, `#${n} `);
    next.lang = SPEECH_LANGUAGE[locale];
    // shortcut: iOS leaves a dead mic behind when it ends a listening itself, so it never may: we end it, on release or the first sentence. Drop once WebKit fixes it.
    next.continuous = true;
    next.onresult = ({ results }) => {
      next.abort();
      note(`heard: ${results[0][0].transcript}`);
      heard.current(results[0][0].transcript);
    };
    // Only what the user can act on: Stop's abort and silence end quietly
    next.onerror = ({ error }) => {
      if (["network", "not-allowed", "service-not-allowed"].includes(error))
        showToast(t("voice.failed"));
    };
    next.onend = () => {
      if (live.current !== next) return;
      live.current = null;
      setListening(false);
    };
    live.current = next;
    next.start();
    setListening(true);
  };
  const stop = () => {
    // Still hands over what was said; not waiting for an end a stuck recognition may never send
    if (live.current) stopThenAbort(live.current);
    ending.current = live.current;
    live.current = null;
    setListening(false);
  };
  return { listening, listen, stop };
};

// A press longer than this is a hold, ending on release; a shorter one is a tap, ending on the next
const HOLD_MS = 400;

/** Copies the temporary diagnosis log, with the browser it came from. */
const CopyLogButton = () => {
  const t = useTranslations();
  const copy = useCopyToClipboard();
  return (
    <AppButton
      variant="ghost"
      size="icon"
      className="rounded-full"
      aria-label={t("voice.copyLog")}
      onClick={() => {
        void copy([navigator.userAgent, ...log].join("\n")).then(() => {
          showToast(t("voice.logCopied"));
        });
      }}
    >
      <ClipboardCopy className="size-5" />
    </AppButton>
  );
};

/** The floating glass mic: listens while held, or from a tap to the next; above the Mini Bar while something plays. */
const MicButton = ({
  listening,
  raised,
  onToggle,
  onRelease,
}: {
  listening: boolean;
  raised: boolean;
  onToggle: () => void;
  onRelease: () => void;
}) => {
  const t = useTranslations();
  const pressedAt = useRef(0);
  return (
    <AppGlass
      raised
      className={cn(
        "fixed left-1/2 z-20 flex -translate-x-1/2 rounded-full",
        raised
          ? "bottom-[calc(var(--tabbar-space)+4.5rem)]"
          : "bottom-[calc(var(--tabbar-space)+0.5rem)]",
      )}
    >
      <AppButton
        variant="ghost"
        size="icon"
        className={cn(
          "touch-none rounded-full select-none [-webkit-touch-callout:none]",
          listening && "animate-pulse text-primary",
        )}
        aria-label={t(listening ? "voice.stop" : "voice.listen")}
        aria-pressed={listening}
        onPointerDown={(event) => {
          // The release reaches the mic even when the finger slides off
          event.currentTarget.setPointerCapture(event.pointerId);
          pressedAt.current = Date.now();
          onToggle();
        }}
        onPointerUp={() => {
          if (Date.now() - pressedAt.current > HOLD_MS) onRelease();
        }}
        onPointerCancel={onRelease}
        // A keyboard's click; a pointer's already toggled on its press
        onClick={(event) => {
          if (event.detail === 0) onToggle();
        }}
      >
        <Mic className="size-6" />
      </AppButton>
      <CopyLogButton />
    </AppGlass>
  );
};

type Choice = { heard: string; hits: Entry[] };

/** The Choice (glossary): what was heard, the entries it may mean and Cancel. */
const VoiceChoice = ({
  choice,
  onClose,
  act,
}: {
  choice: Choice | null;
  onClose: () => void;
  act: (entry: Entry) => void;
}) => {
  const t = useTranslations();
  // The last Choice stays on the sheet while it slides out
  const [shown, setShown] = useState(choice);
  if (choice && choice !== shown) setShown(choice);
  return (
    <AppActions
      open={choice !== null}
      onClose={onClose}
      label={t("voice.choose", { heard: shown?.heard ?? "" })}
      options={(shown?.hits ?? []).map((hit) => ({
        key: hit.key,
        label: [hit.title, hit.subtitle].filter(Boolean).join(" · "),
        onPick: () => {
          act(hit);
        },
      }))}
      cancelLabel={t("nav.cancel")}
    />
  );
};

/**
 * The Voice Command (glossary; docs/adr/0035): a glass mic at the bottom centre, above the Mini Bar
 * while something plays. A tap listens in the user's Language until they stop talking; one sure
 * match plays (a Song) or opens, several ask with a Choice, none says so. Hidden Offline and
 * where the browser has no speech recognition.
 */
export const VoiceCommand = () => {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const { play } = usePlaying();
  const { videoId: playing } = usePlayingVideo();
  const { online = true } = useNetwork();
  const entries = useVoiceEntries();
  const [choice, setChoice] = useState<Choice | null>(null);
  const act = (entry: Entry) => {
    if (entry.videoId) play(entry.videoId, null);
    else router.push(entry.href);
  };
  const { listening, listen, stop } = useListening((heard) => {
    // shortcut: "play" and "open" act alike (a Song plays, the rest opens); a Saved Playlist only opens, play it from its page until a Voice Command can start one
    const { words } = parseVoiceCommand(heard, locale);
    const { hits, sure } = matchVoiceCommand(entries, words);
    const [first] = hits;
    if (!first) showToast(t("voice.none", { heard }));
    else if (sure) act(first);
    else setChoice({ heard, hits });
  });
  const Recognition = useSyncExternalStore(subscribeNever, speechRecognition, () => undefined);

  if (!Recognition || !online) return null;
  return (
    <>
      <MicButton
        listening={listening}
        raised={playing !== null}
        onToggle={() => {
          if (listening) stop();
          else listen(Recognition);
        }}
        onRelease={stop}
      />
      <VoiceChoice
        choice={choice}
        onClose={() => {
          setChoice(null);
        }}
        act={act}
      />
    </>
  );
};
