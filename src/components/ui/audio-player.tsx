"use client";

import { mergeProps } from "@base-ui/react/merge-props";
import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import { useRender } from "@base-ui/react/use-render";
import {
  createContext,
  useContext,
  useMemo,
  useState,
} from "react";
import type {
  ComponentProps,
  CSSProperties,
  KeyboardEvent,
  ReactNode,
} from "react";

import type { AudioPlayerController } from "@/lib/hooks/use-audio-player";
import { useFrameSource } from "@/lib/hooks/use-frame-source";
import { clamp } from "@/lib/audio/decibels";
import { formatTime } from "@/lib/audio/time";
import { cn } from "cn";

const DEFAULT_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];
const SEEK_STEP = 5;
const SEEK_LARGE_STEP = 15;
const VOLUME_STEP = 0.05;

interface AudioPlayerContextValue {
  player: AudioPlayerController;
  onPrevious?: (() => void) | undefined;
  onNext?: (() => void) | undefined;
}

const AudioPlayerContext = createContext<AudioPlayerContextValue | null>(null);

const useAudioPlayerPart = (part: string) => {
  const context = useContext(AudioPlayerContext);
  if (!context) {
    throw new Error(`${part} must be used inside AudioPlayer.`);
  }
  return context;
};

/** The player controller of the surrounding `AudioPlayer`. */
export const useAudioPlayerContext = (): AudioPlayerController =>
  useAudioPlayerPart("useAudioPlayerContext").player;

// Patched for Bom Time: always controlled from outside (the Now Playing <video>), so the
// internal <audio> mode, its options, onTimeUpdate and the volume control are gone
export interface AudioPlayerProps extends ComponentProps<"div"> {
  player: AudioPlayerController;
  /** Enables the previous button. */
  onPrevious?: (() => void) | undefined;
  /** Enables the next button. */
  onNext?: (() => void) | undefined;
  /** Keyboard shortcuts while focus is inside. Default true. */
  shortcuts?: boolean;
}

const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName));

type ShortcutEvent = Pick<
  KeyboardEvent<HTMLElement>,
  "key" | "shiftKey" | "target"
>;

const inSliderTarget = (target: HTMLElement) =>
  target.getAttribute("type") === "range" ||
  target.getAttribute("role") === "slider";

// Patched for Bom Time: shortcutFor split by kind of key, which fallow found too complex
const toggleKey = (target: HTMLElement, player: AudioPlayerController) =>
  target.tagName === "BUTTON" || isEditable(target) ? null : () => player.toggle();

const arrowKey = (
  { key, shiftKey }: ShortcutEvent,
  player: AudioPlayerController
): (() => void) | undefined => {
  const seekAmount = shiftKey ? SEEK_LARGE_STEP : SEEK_STEP;
  const arrows: Record<string, () => void> = {
    ArrowDown: () => player.setVolume(clamp(player.volume - VOLUME_STEP, 0, 1)),
    ArrowLeft: () => player.seek(player.currentTime - seekAmount),
    ArrowRight: () => player.seek(player.currentTime + seekAmount),
    ArrowUp: () => player.setVolume(clamp(player.volume + VOLUME_STEP, 0, 1)),
  };
  return arrows[key];
};

/** The player action for a key, or null to let the key through. */
const shortcutFor = (
  event: ShortcutEvent,
  player: AudioPlayerController
): (() => void) | null => {
  const target = event.target as HTMLElement;
  if (event.key === " " || event.key === "k") {
    return toggleKey(target, player);
  }
  const arrow = arrowKey(event, player);
  if (arrow) {
    return inSliderTarget(target) ? null : arrow;
  }
  const others: Record<string, () => void> = {
    End: () => player.seek(player.duration),
    Home: () => player.seek(0),
    m: () => player.setMuted(!player.muted),
  };
  return others[event.key] ?? null;
};

// Patched for Bom Time: split out of PlayerRoot, which fallow found too complex
const flag = (on: boolean) => (on ? "" : undefined);

const stateAttributes = (player: AudioPlayerController) => ({
  "data-ended": flag(player.status === "ended"),
  "data-error": flag(player.status === "error"),
  "data-loading": flag(player.status === "loading"),
  "data-muted": flag(player.muted),
  "data-paused": flag(!player.playing),
  "data-playing": flag(player.playing),
});

const ignored = (event: KeyboardEvent<HTMLDivElement>) =>
  event.defaultPrevented || event.metaKey || event.ctrlKey;

const PlayerRoot = ({
  player,
  onPrevious,
  onNext,
  shortcuts,
  className,
  children,
  onKeyDown,
  ...props
}: AudioPlayerProps) => {
  const contextValue = useMemo<AudioPlayerContextValue>(
    () => ({ onNext, onPrevious, player }),
    [onNext, onPrevious, player]
  );

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    const action = shortcuts && !ignored(event) ? shortcutFor(event, player) : null;
    if (action) {
      event.preventDefault();
      action();
    }
  };

  return (
    <AudioPlayerContext.Provider value={contextValue}>
      <div
        className={cn(
          "group/audio-player flex flex-wrap items-center gap-x-3 gap-y-2 outline-none",
          className
        )}
        {...stateAttributes(player)}
        data-slot="audio-player"
        onKeyDown={handleKeyDown}
        role="group"
        {...props}
      >
        {children}
      </div>
    </AudioPlayerContext.Provider>
  );
};

export const AudioPlayer = ({ shortcuts = true, ...props }: AudioPlayerProps) => (
  <PlayerRoot shortcuts={shortcuts} {...props} />
);

export const AudioPlayerArtwork = ({
  className,
  alt = "",
  ...props
}: ComponentProps<"img">) => (
  <img
    alt={alt}
    className={cn(
      "bg-muted size-12 shrink-0 rounded-lg object-cover",
      className
    )}
    data-slot="audio-player-artwork"
    {...props}
  />
);

export const AudioPlayerTitle = ({
  className,
  ...props
}: ComponentProps<"span">) => (
  <span
    className={cn("truncate text-sm font-medium", className)}
    data-slot="audio-player-title"
    {...props}
  />
);

export const AudioPlayerDescription = ({
  className,
  ...props
}: ComponentProps<"span">) => (
  <span
    className={cn("text-muted-foreground truncate text-xs", className)}
    data-slot="audio-player-description"
    {...props}
  />
);

export const AudioPlayerControls = ({
  className,
  ...props
}: ComponentProps<"div">) => (
  <div
    className={cn("flex items-center gap-1", className)}
    data-slot="audio-player-controls"
    {...props}
  />
);

const buttonClass =
  "inline-flex size-8 shrink-0 items-center justify-center rounded-full text-foreground outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/30 disabled:pointer-events-none disabled:opacity-40 [&_svg:not([class*='size-'])]:size-4";

type PlayerButtonProps = Omit<
  useRender.ComponentProps<"button">,
  "children"
> & {
  children?: ReactNode;
};

const usePlayerButton = (
  slot: string,
  label: string,
  onClick: () => void,
  { render, className, children, ...props }: PlayerButtonProps,
  options: { disabled?: boolean; state?: Record<string, boolean> } = {}
) =>
  useRender({
    defaultTagName: "button",
    props: mergeProps<"button">(
      {
        "aria-label": label,
        children: children ?? <span className="text-xs">{label}</span>,
        className: cn(buttonClass, !children && "w-auto px-2.5", className),
        disabled: options.disabled,
        onClick,
        type: "button",
      },
      props
    ),
    render,
    state: { slot, ...options.state },
  });

export interface AudioPlayerPlayProps extends Omit<
  useRender.ComponentProps<"button">,
  "children"
> {
  children?:
    | ReactNode
    | ((state: { playing: boolean; loading: boolean }) => ReactNode);
}

export const AudioPlayerPlay = ({
  children,
  className,
  ...props
}: AudioPlayerPlayProps) => {
  const { player } = useAudioPlayerPart("AudioPlayerPlay");
  const loading = player.status === "loading";
  const content =
    typeof children === "function"
      ? children({ loading, playing: player.playing })
      : children;
  return usePlayerButton(
    "audio-player-play",
    player.playing ? "Pause" : "Play",
    () => {
      player.toggle();
    },
    {
      children: content,
      className: cn(
        "bg-primary text-primary-foreground hover:bg-primary/85 size-10",
        className
      ),
      ...props,
    },
    {
      disabled: player.status === "idle" || player.status === "error",
      state: { loading, playing: player.playing },
    }
  );
};

export const AudioPlayerPrevious = (props: PlayerButtonProps) => {
  const { onPrevious } = useAudioPlayerPart("AudioPlayerPrevious");
  return usePlayerButton(
    "audio-player-previous",
    "Previous",
    () => onPrevious?.(),
    props,
    {
      disabled: !onPrevious,
    }
  );
};

export const AudioPlayerNext = (props: PlayerButtonProps) => {
  const { onNext } = useAudioPlayerPart("AudioPlayerNext");
  return usePlayerButton("audio-player-next", "Next", () => onNext?.(), props, {
    disabled: !onNext,
  });
};

export interface AudioPlayerSkipProps extends PlayerButtonProps {
  /** Default 10. */
  seconds?: number;
}

export const AudioPlayerSkipBack = ({
  seconds = 10,
  ...props
}: AudioPlayerSkipProps) => {
  const { player } = useAudioPlayerPart("AudioPlayerSkipBack");
  return usePlayerButton(
    "audio-player-skip-back",
    `Back ${seconds} seconds`,
    () => player.seek(player.currentTime - seconds),
    props
  );
};

export const AudioPlayerSkipForward = ({
  seconds = 10,
  ...props
}: AudioPlayerSkipProps) => {
  const { player } = useAudioPlayerPart("AudioPlayerSkipForward");
  return usePlayerButton(
    "audio-player-skip-forward",
    `Forward ${seconds} seconds`,
    () => player.seek(player.currentTime + seconds),
    props
  );
};

export interface AudioPlayerSeekProps extends Omit<
  SliderPrimitive.Root.Props<number>,
  | "value"
  | "defaultValue"
  | "onValueChange"
  | "onValueCommitted"
  | "min"
  | "max"
  | "step"
> {
  /** Seconds per arrow key. Default 5. */
  step?: number;
  /** Seconds per Shift+arrow. Default 15. */
  largeStep?: number;
}

// Patched for Bom Time: the track and thumb, split out of AudioPlayerSeek, which fallow found too long
const SeekControl = ({
  bufferedPercent,
  duration,
  largeStep,
  player,
  step,
  value,
}: {
  bufferedPercent: number;
  duration: number;
  largeStep: number;
  player: AudioPlayerController;
  step: number;
  value: number;
}) => (
  <SliderPrimitive.Control className="relative flex h-4 w-full items-center px-1.5 before:absolute before:inset-x-0 before:-inset-y-1.5 pointer-coarse:before:-inset-y-3">
    <SliderPrimitive.Track
      className="bg-input/90 relative h-1 w-full grow rounded-full"
      data-slot="audio-player-seek-track"
    >
      <div
        className="bg-muted-foreground/25 absolute inset-y-0 left-0 w-(--buffered) rounded-full"
        data-slot="audio-player-seek-buffered"
        style={{ "--buffered": `${bufferedPercent}%` } as CSSProperties}
      />
      <SliderPrimitive.Indicator
        className="bg-primary rounded-full"
        data-slot="audio-player-seek-range"
      />
      <SliderPrimitive.Thumb
        aria-label="Seek"
        className="bg-background ring-foreground/15 hover:ring-ring/30 focus-visible:ring-ring/40 block size-3 shrink-0 rounded-full shadow-sm ring-1 outline-hidden transition-[box-shadow] hover:ring-4 focus-visible:ring-4"
        data-slot="audio-player-seek-thumb"
        getAriaValueText={() =>
          `${formatTime(value)} of ${formatTime(duration)}`
        }
        onKeyDown={(event) => {
          const amount = event.shiftKey ? largeStep : step;
          if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
            event.preventDefault();
            player.seek(
              value + (event.key === "ArrowRight" ? amount : -amount)
            );
          }
        }}
      />
    </SliderPrimitive.Track>
  </SliderPrimitive.Control>
);

export const AudioPlayerSeek = ({
  step = SEEK_STEP,
  largeStep = SEEK_LARGE_STEP,
  className,
  ...props
}: AudioPlayerSeekProps) => {
  const { player } = useAudioPlayerPart("AudioPlayerSeek");
  const [time, setTime] = useState(player.currentTime);
  const [dragValue, setDragValue] = useState<number | null>(null);
  const duration = player.duration || 0;

  useFrameSource(player.time, (next) => {
    if (dragValue === null) {
      setTime(next);
    }
  });

  const value = dragValue ?? time;
  const bufferedPercent =
    duration > 0 ? clamp(player.buffered / duration, 0, 1) * 100 : 0;

  return (
    <SliderPrimitive.Root
      className={cn(
        "relative flex min-w-24 flex-1 touch-none items-center select-none",
        className
      )}
      data-slot="audio-player-seek"
      disabled={duration === 0}
      largeStep={largeStep}
      max={Math.max(duration, 0.001)}
      min={0}
      onValueChange={(next) => setDragValue(next)}
      onValueCommitted={(next) => {
        player.seek(next);
        setTime(next);
        setDragValue(null);
      }}
      step={0.01}
      value={clamp(value, 0, Math.max(duration, 0.001))}
      {...props}
    >
      <SeekControl
        bufferedPercent={bufferedPercent}
        duration={duration}
        largeStep={largeStep}
        player={player}
        step={step}
        value={value}
      />
    </SliderPrimitive.Root>
  );
};

export interface AudioPlayerTimeProps extends ComponentProps<"span"> {
  /** Default `current`. */
  type?: "current" | "remaining" | "duration";
  format?: (
    seconds: number,
    type: "current" | "remaining" | "duration"
  ) => string;
}

const defaultTimeFormat = (
  seconds: number,
  type: "current" | "remaining" | "duration"
) => formatTime(seconds, { remaining: type === "remaining" });

export const AudioPlayerTime = ({
  type = "current",
  format = defaultTimeFormat,
  className,
  style,
  ...props
}: AudioPlayerTimeProps) => {
  const { player } = useAudioPlayerPart("AudioPlayerTime");
  // As wide as the longest time this track can show, so it never shifts.
  const timeWidth = Math.max(
    format(0, type).length,
    format(player.duration, type).length
  );
  let seconds = player.currentTime;
  if (type === "duration") {
    seconds = player.duration;
  } else if (type === "remaining") {
    seconds = Math.max(0, player.duration - player.currentTime);
  }
  return (
    <span
      className={cn(
        "text-muted-foreground inline-block min-w-(--audio-player-time-width) text-end font-mono text-xs whitespace-nowrap tabular-nums",
        className
      )}
      data-slot="audio-player-time"
      data-type={type}
      style={
        {
          "--audio-player-time-width": `${timeWidth}ch`,
          ...style,
        } as CSSProperties
      }
      {...props}
    >
      {format(seconds, type)}
    </span>
  );
};

export interface AudioPlayerRateProps extends PlayerButtonProps {
  rates?: number[];
}

export const AudioPlayerRate = ({
  rates = DEFAULT_RATES,
  children,
  ...props
}: AudioPlayerRateProps) => {
  const { player } = useAudioPlayerPart("AudioPlayerRate");
  const index = rates.indexOf(player.playbackRate);
  const next = rates[(index + 1) % rates.length] ?? 1;
  return usePlayerButton(
    "audio-player-rate",
    `Playback speed ${player.playbackRate}×`,
    () => player.setPlaybackRate(next),
    {
      children: children ?? (
        <span
          className="inline-block min-w-(--rate-width) text-center font-mono text-xs tabular-nums"
          style={
            {
              "--rate-width": `${Math.max(...rates.map((rate) => `${rate}×`.length))}ch`,
            } as CSSProperties
          }
        >
          {player.playbackRate}×
        </span>
      ),
      ...props,
      className: cn("w-auto px-2", props.className),
    }
  );
};

export const AudioPlayerLoop = (props: PlayerButtonProps) => {
  const { player } = useAudioPlayerPart("AudioPlayerLoop");
  return usePlayerButton(
    "audio-player-loop",
    player.loop ? "Loop on" : "Loop off",
    () => player.setLoop(!player.loop),
    {
      "aria-pressed": player.loop,
      ...props,
      className: cn(
        "aria-pressed:bg-muted aria-pressed:text-primary",
        props.className
      ),
    },
    { state: { looping: player.loop } }
  );
};
