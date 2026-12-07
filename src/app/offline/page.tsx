import { OfflinePanel } from "@/features/music/components/offline-panel";

// Public and the same for everyone: the service worker caches it for Offline (ADR 0012)
const OfflinePage = () => (
  <main className="flex flex-1 flex-col pt-safe">
    <OfflinePanel />
  </main>
);

export default OfflinePage;
