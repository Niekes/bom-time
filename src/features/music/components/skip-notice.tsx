"use client";

import { useTranslations } from "next-intl";

import { AppButton } from "@/components/app-button";
import type { SkipSegment } from "@/features/music/types/skip";

type Props = { segment: SkipSegment; onJumpBack: () => void; onHold: (held: boolean) => void };

/**
 * "Sponsor übersprungen" over the player, with a way to watch the part after all. It stays
 * while its button has focus, so a keyboard user can reach the button before it hides.
 */
export const SkipNotice = ({ segment, onJumpBack, onHold }: Props) => {
  const t = useTranslations();
  return (
    <output className="absolute bottom-16 left-3 z-10 flex items-center gap-3 rounded-md bg-black/80 px-3 py-2 text-sm text-white">
      {t("music.skipped", { kind: t(`music.kinds.${segment.category}`) })}
      <AppButton
        type="button"
        onClick={onJumpBack}
        onFocus={() => {
          onHold(true);
        }}
        onBlur={() => {
          onHold(false);
        }}
        // The default variant sets no dark background that would beat the white
        className="bg-white text-black hover:bg-white/90 focus-visible:ring-white"
      >
        {t("music.jumpBack")}
      </AppButton>
    </output>
  );
};
