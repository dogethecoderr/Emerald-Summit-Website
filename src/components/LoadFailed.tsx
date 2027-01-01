import { loadSummitContent } from '../services/summitContent';
import { Button } from '@/components/ui/button';

/** In place of tracks that couldn't be loaded. It keeps trying on its own too (services/summitContent.ts). */
export default function LoadFailed() {
  return (
    <div className="mx-auto max-w-md space-y-3 px-6 py-16 text-center">
      <p role="alert">We couldn't load the tracks. Check your connection and try again.</p>
      <Button variant="outline" onClick={() => void loadSummitContent()}>Try again</Button>
    </div>
  );
}
