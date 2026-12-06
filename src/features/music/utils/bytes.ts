import type { useFormatter } from "next-intl";

/** A file size as people read it: from 1 GB in GB with one decimal, below in whole MB. */
export const formatBytes = (format: ReturnType<typeof useFormatter>, bytes: number) =>
  bytes >= 1e9
    ? format.number(bytes / 1e9, { style: "unit", unit: "gigabyte", maximumFractionDigits: 1 })
    : format.number(bytes / 1e6, { style: "unit", unit: "megabyte", maximumFractionDigits: 0 });
