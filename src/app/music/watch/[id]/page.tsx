import { notFound } from "next/navigation";

import { videoIdParam } from "@/features/music/api/progress-input";
import { WatchPanel } from "@/features/music/components/watch-panel";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ list?: string | string[] }>;
};

const WatchPage = async ({ params, searchParams }: Props) => {
  const [{ id }, { list }] = await Promise.all([params, searchParams]);
  if (!videoIdParam.safeParse(id).success) notFound();
  return <WatchPanel videoId={id} list={typeof list === "string" ? list : null} />;
};

export default WatchPage;
