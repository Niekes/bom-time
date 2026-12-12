"use client";

import { useNetwork } from "ahooks";
import annyang from "annyang";
import { cn } from "cn";
import { Mic } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useSyncExternalStore } from "react";

import { type Entry, useVoiceEntries } from "@/app/(shell)/voice-entries";
import { AppActions } from "@/components/app-actions";
import { AppButton } from "@/components/app-button";
import { AppGlass } from "@/components/app-glass";
import { usePlaying } from "@/features/music/hooks/use-playing";
import { usePlayingVideo } from "@/features/music/hooks/use-playing-video";
import { showToast } from "@/lib/toast";
import { matchVoiceCommand, parseVoiceCommand } from "@/lib/voice-command";

const SPEECH_LANGUAGE = { de: "de-DE", "pt-BR": "pt-BR" };

// Whether the browser has speech recognition never changes
const subscribeNever = () => () => undefined;

/** Whether annyang listens, handing each sentence it hears to `onHeard`, one per tap. */
const useListening = (onHeard: (heard: string) => void) => {
  const t = useTranslations();
  const [listening, setListening] = useState(false);
  // Re-subscribed each render, so a sentence meets the entries loaded by then
  useEffect(() => {
    const offs = [
      annyang.addCallback("start", () => {
        setListening(true);
      }),
      annyang.addCallback("end", () => {
        setListening(false);
      }),
      // Only what the user can act on: Stop's abort and silence end quietly
      ...(["errorNetwork", "errorPermissionBlocked", "errorPermissionDenied"] as const).map(
        (type) =>
          annyang.addCallback(type, () => {
            showToast(t("voice.failed"));
          }),
      ),
      annyang.addCallback("result", ([heard = ""]) => {
        annyang.abort();
        onHeard(heard);
      }),
    ];
    return () => {
      for (const off of offs) off();
    };
  });
  return listening;
};

/** The floating glass mic: listens in the user's Language, or stops; above the Mini Bar while something plays. */
const MicButton = ({ listening, raised }: { listening: boolean; raised: boolean }) => {
  const t = useTranslations();
  const locale = useLocale();
  return (
    <AppGlass
      raised
      className={cn(
        "fixed left-1/2 z-20 -translate-x-1/2 rounded-full",
        raised
          ? "bottom-[calc(var(--tabbar-space)+4.5rem)]"
          : "bottom-[calc(var(--tabbar-space)+0.5rem)]",
      )}
    >
      <AppButton
        variant="ghost"
        size="icon"
        className={cn("rounded-full", listening && "animate-pulse text-primary")}
        aria-label={t(listening ? "voice.stop" : "voice.listen")}
        aria-pressed={listening}
        onClick={() => {
          if (listening) {
            annyang.abort();
            return;
          }
          annyang.setLanguage(SPEECH_LANGUAGE[locale]);
          annyang.start({ autoRestart: false, continuous: false });
        }}
      >
        <Mic className="size-6" />
      </AppButton>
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
  const listening = useListening((heard) => {
    // shortcut: "play" and "open" act alike (a Song plays, the rest opens); a Saved Playlist only opens, play it from its page until a Voice Command can start one
    const { words } = parseVoiceCommand(heard, locale);
    const { hits, sure } = matchVoiceCommand(entries, words);
    const [first] = hits;
    if (!first) showToast(t("voice.none", { heard }));
    else if (sure) act(first);
    else setChoice({ heard, hits });
  });
  const supported = useSyncExternalStore(
    subscribeNever,
    annyang.isSpeechRecognitionSupported,
    () => false,
  );

  if (!supported || !online) return null;
  return (
    <>
      <MicButton listening={listening} raised={playing !== null} />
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
