interface LoadIssuesProps {
  overloaded: number;
  nearLimit: number;
}

/** "N overloaded" (above 100%) and "N near limit" (90–100%), shown separately everywhere. */
export function LoadIssues({ overloaded, nearLimit }: LoadIssuesProps) {
  return (
    <>
      {overloaded > 0 && (
        <span className="mono text-xs text-status-danger whitespace-nowrap">
          <span aria-hidden>⚠</span> {overloaded} overloaded
        </span>
      )}
      {nearLimit > 0 && (
        <span className="mono text-xs text-status-warning whitespace-nowrap">
          <span aria-hidden>◐</span> {nearLimit} near limit
        </span>
      )}
    </>
  );
}
