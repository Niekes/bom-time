"use client";

// lucide-animated's audio-lines, patched by hand with the owner's approval (ADR 0010): its four
// moving bars are a list mapped to motion.path, and the drawing is a component of its own, so
// each function stays under fallow's unit size. Same paths, timings and API as upstream.

import { motion, useAnimation } from "motion/react";
import type { HTMLAttributes } from "react";
import { forwardRef, useCallback, useImperativeHandle, useRef } from "react";

import { cn } from "cn";

export interface AudioLinesIconHandle {
  startAnimation: () => void;
  stopAnimation: () => void;
}

interface AudioLinesIconProps extends HTMLAttributes<HTMLDivElement> {
  size?: number;
}

// Each moving bar: its path at rest, the path it shrinks or grows to, and seconds per round
const BARS = [
  { rest: "M6 6v11", moved: "M6 10v3", duration: 1.5 },
  { rest: "M10 3v18", moved: "M10 9v5", duration: 1 },
  { rest: "M14 8v7", moved: "M14 6v11", duration: 0.8 },
  { rest: "M18 5v13", moved: "M18 7v9", duration: 1.5 },
];

/** The drawing: a still bar at each end, the four moving ones between. */
const Lines = ({
  controls,
  size,
}: {
  controls: ReturnType<typeof useAnimation>;
  size: number;
}) => (
  <svg
    fill="none"
    height={size}
    stroke="currentColor"
    strokeLinecap="round"
    strokeLinejoin="round"
    strokeWidth="2"
    viewBox="0 0 24 24"
    width={size}
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M2 10v3" />
    {BARS.map(({ rest, moved, duration }) => (
      <motion.path
        key={rest}
        animate={controls}
        d={rest}
        variants={{
          normal: { d: rest },
          animate: {
            d: [rest, moved, rest],
            transition: { duration, repeat: Number.POSITIVE_INFINITY },
          },
        }}
      />
    ))}
    <path d="M22 10v3" />
  </svg>
);

const AudioLinesIcon = forwardRef<AudioLinesIconHandle, AudioLinesIconProps>(
  ({ onMouseEnter, onMouseLeave, className, size = 28, ...props }, ref) => {
    const controls = useAnimation();
    const isControlledRef = useRef(false);

    useImperativeHandle(ref, () => {
      isControlledRef.current = true;

      return {
        startAnimation: () => controls.start("animate"),
        stopAnimation: () => controls.start("normal"),
      };
    });

    const handleMouseEnter = useCallback(
      (e: React.MouseEvent<HTMLDivElement>) => {
        if (isControlledRef.current) {
          onMouseEnter?.(e);
        } else {
          controls.start("animate");
        }
      },
      [controls, onMouseEnter]
    );

    const handleMouseLeave = useCallback(
      (e: React.MouseEvent<HTMLDivElement>) => {
        if (isControlledRef.current) {
          onMouseLeave?.(e);
        } else {
          controls.start("normal");
        }
      },
      [controls, onMouseLeave]
    );

    return (
      <div
        className={cn(className)}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        {...props}
      >
        <Lines controls={controls} size={size} />
      </div>
    );
  }
);

AudioLinesIcon.displayName = "AudioLinesIcon";

export { AudioLinesIcon };
