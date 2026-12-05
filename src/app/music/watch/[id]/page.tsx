import { notFound } from "next/navigation";

import { WatchPanel } from "@/features/music/components/watch-panel";
import { VIDEO_ID_ONLY } from "@/features/music/utils/links";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ list?: string | string[] }>;
};

const WatchPage = async ({ params, searchParams }: Props) => {
  const [{ id }, { list }] = await Promise.all([params, searchParams]);
  if (!VIDEO_ID_ONLY.test(id)) notFound();
  return <WatchPanel videoId={id} list={typeof list === "string" ? list : null} />;
};

export default WatchPage;
