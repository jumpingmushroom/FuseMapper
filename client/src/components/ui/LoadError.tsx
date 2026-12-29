import { Button } from './Button';

/** Shown when a request failed, so an outage never looks like missing data. */
export function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="py-12 px-4 text-center">
      <p className="font-semibold text-ink mb-1">Couldn't load your data</p>
      <p className="text-sm text-ink-muted mb-4">
        The FuseMapper server didn't respond as expected. Your data has not been changed.
      </p>
      <Button onClick={onRetry}>Try again</Button>
    </div>
  );
}
