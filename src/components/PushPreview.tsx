import { pushPreviewBody } from '../models/broadcast';

/** Roughly how a phone shows a push: app icon, title, message. */
export default function PushPreview({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex max-w-sm items-center gap-3 rounded-2xl bg-muted p-3" aria-label="Push preview" role="group">
      <img src="/favicon-dragon.png" alt="" className="h-10 w-10 rounded-lg" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <p className="line-clamp-2 min-w-0 flex-1 break-words text-sm font-semibold">{title.trim() || 'Title'}</p>
          <span className="text-xs text-muted-foreground">now</span>
        </div>
        <p className="line-clamp-4 break-words text-sm">{pushPreviewBody(body) || 'Message'}</p>
      </div>
    </div>
  );
}
