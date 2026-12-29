import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Link, Route, Routes, useLocation, useNavigate, useNavigationType, useParams, useSearchParams,
} from 'react-router-dom';
import { Zap, ChevronRight, ArrowLeft, AlertTriangle } from 'lucide-react';
import clsx from 'clsx';
import {
  FUSE_TYPES, calculateFuseLoad, countLoadIssues, formatWattage, isNearLimit, isOverloaded,
} from '@fusemapper/shared';
import type { DeviceWithRoom, FuseWithSockets, PanelWithRows } from '@fusemapper/shared';
import { ApiError } from '@/api/client';
import { usePanels, usePanel } from '@/hooks/usePanels';
import { LoadError } from '@/components/ui';
import { LoadBar } from '@/components/ui/LoadBar';
import { NotFoundPage } from './NotFoundPage';
import { computePanelLoad } from './panel-summary';

const listRow = 'w-full min-h-[44px] flex items-center gap-3 px-4 py-3 hover:bg-black/5 text-left';
/** Lets the header arrow step back in history instead of adding a duplicate entry. */
const fromParent = { fromParent: true };

const breakerUrl = (panelId: string, fuseId: string) => `/panels/${panelId}?breaker=${fuseId}`;
const breakerName = (fuse: FuseWithSockets) => fuse.label || 'Unnamed breaker';
const unassignedFuses = (panel: PanelWithRows) => (panel.fuses ?? []).filter((f) => !f.rowId);
const allFuses = (panel: PanelWithRows) => [
  ...panel.rows.flatMap((r) => r.fuses),
  ...unassignedFuses(panel),
];

function slotLabel({ slotNumber, poles }: FuseWithSockets): string {
  if (slotNumber == null) return '–';
  return poles > 1 ? `${slotNumber}–${slotNumber + poles - 1}` : `${slotNumber}`;
}

function ratingLabel(fuse: FuseWithSockets): string {
  const type = FUSE_TYPES.find((t) => t.value === fuse.type)?.label ?? fuse.type;
  return [
    fuse.amperage && `${fuse.curveType ?? ''}${fuse.amperage}A`,
    type,
    !fuse.isActive && 'inactive',
  ].filter(Boolean).join(' · ');
}

interface DeviceGroup {
  id: string;
  title: string;
  room?: string;
  devices: DeviceWithRoom[];
}

/** Everything on a breaker, grouped by where it is connected. */
function deviceGroups(fuse: FuseWithSockets): DeviceGroup[] {
  const groups: DeviceGroup[] = (fuse.sockets ?? []).map((s) => ({
    id: s.id,
    title: s.label || `Socket ${s.sortOrder + 1}`,
    room: s.room?.name,
    devices: s.devices,
  }));
  for (const jb of fuse.junctionBoxes ?? []) {
    const title = jb.label || `Junction box ${jb.sortOrder + 1}`;
    const room = jb.room?.name;
    if (jb.devices.length > 0 || jb.sockets.length === 0) {
      groups.push({ id: jb.id, title, room, devices: jb.devices });
    }
    for (const s of jb.sockets) {
      groups.push({
        id: s.id,
        title: `${title} › ${s.label || `Socket ${s.sortOrder + 1}`}`,
        room: s.room?.name ?? room,
        devices: s.devices,
      });
    }
  }
  if (fuse.hardwiredDevices?.length) {
    groups.push({ id: 'hardwired', title: 'Hardwired', devices: fuse.hardwiredDevices });
  }
  return groups;
}

interface SearchHit {
  panel: PanelWithRows;
  fuse: FuseWithSockets;
  matches: string[];
  slotMatch: boolean;
}

function searchBreakers(panels: PanelWithRows[], query: string): SearchHit[] {
  const q = query.trim().toLowerCase();
  const slot = Number(q);
  const has = (text?: string | null) => !!text?.toLowerCase().includes(q);
  const hits: SearchHit[] = [];

  for (const panel of panels) {
    for (const fuse of allFuses(panel)) {
      const groups = deviceGroups(fuse);
      const devices = groups.flatMap((g) => g.devices);
      const rooms = new Set([...groups.map((g) => g.room), ...devices.map((d) => d.room?.name)]);
      const slotMatch = fuse.slotNumber != null && (
        (slot >= fuse.slotNumber && slot < fuse.slotNumber + fuse.poles)
        || q.replace('-', '–') === slotLabel(fuse)
      );
      const matches = [
        ...(slotMatch ? [`Slot ${slotLabel(fuse)}`] : []),
        ...(has(fuse.label) ? ['Breaker name'] : []),
        ...devices.filter((d) => has(d.name)).map((d) => `Device: ${d.name}`),
        ...[...rooms].filter(has).map((r) => `Room: ${r}`),
      ];
      if (matches.length > 0) hits.push({ panel, fuse, matches, slotMatch });
    }
  }
  // "5" should show slot 5 before a breaker called "Bedroom 5".
  return hits.sort((a, b) => Number(b.slotMatch) - Number(a.slotMatch));
}

function PhonePage({ title, back, children }: {
  title: string;
  back?: { to: string; label: string };
  children: ReactNode;
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0);
  }, [location.key, navigationType]);

  return (
    <div className="min-h-screen flex flex-col bg-paper">
      <header className="flex items-center gap-2 px-4 py-1.5 min-h-[56px] bg-slate-chrome-900 text-white">
        {back ? (
          <Link
            to={back.to}
            replace
            onClick={(e) => {
              if (!location.state?.fromParent) return;
              e.preventDefault();
              navigate(-1);
            }}
            className="-ml-3 w-11 h-11 flex items-center justify-center flex-shrink-0 rounded hover:bg-slate-chrome-800"
            aria-label={back.label}
          >
            <ArrowLeft size={20} />
          </Link>
        ) : (
          <Zap size={18} className="stroke-white flex-shrink-0" aria-hidden />
        )}
        <h1 className="text-base font-medium flex-1 min-w-0 break-words">{title}</h1>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="px-4 py-3 border-t border-hairline bg-surface">
        <p className="text-xs text-ink-muted text-center">Open on a larger screen to edit.</p>
      </footer>
    </div>
  );
}

function Loading() {
  return (
    <div role="status" aria-label="Loading" className="flex items-center justify-center h-64">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="p-6 text-center text-sm text-ink-muted">{children}</p>;
}

function IssueCounts({ overloaded, nearLimit }: { overloaded: number; nearLimit: number }) {
  return (
    <>
      {overloaded > 0 && <span className="text-status-danger"> · {overloaded} overloaded</span>}
      {nearLimit > 0 && <span className="text-status-danger"> · {nearLimit} near limit</span>}
    </>
  );
}

function PanelSummary({ panel }: { panel: PanelWithRows }) {
  const { breakerCount, totalKw, overloadedCount, nearLimitCount } = computePanelLoad(panel);
  return (
    <div className="mono text-xs text-ink-muted">
      {breakerCount} breaker{breakerCount !== 1 ? 's' : ''} · {totalKw.toFixed(1)} kW
      <IssueCounts overloaded={overloadedCount} nearLimit={nearLimitCount} />
    </div>
  );
}

function SlotBadge({ fuse }: { fuse: FuseWithSockets }) {
  return (
    <span className="mono text-lg font-medium text-ink w-16 flex-shrink-0 text-center whitespace-nowrap">
      <span className="sr-only">{fuse.slotNumber == null ? 'No slot number' : 'Slot '}</span>
      <span aria-hidden={fuse.slotNumber == null}>{slotLabel(fuse)}</span>
    </span>
  );
}

function BreakerLoad({ fuse }: { fuse: FuseWithSockets }) {
  if (!fuse.amperage) return null;
  const { loadPercentage, status } = calculateFuseLoad(fuse);
  const issue = isOverloaded(loadPercentage)
    ? 'Overloaded'
    : isNearLimit(loadPercentage) ? 'Near limit' : null;
  return (
    <div className="flex items-center gap-2 mt-1">
      <LoadBar
        percent={loadPercentage}
        status={fuse.isActive ? status : 'inactive'}
        aria-label={`${breakerName(fuse)} load ${Math.round(loadPercentage)}%`}
        className="flex-1 max-w-[120px]"
      />
      <span className="mono text-xs text-ink-muted">{Math.round(loadPercentage)}%</span>
      {issue && (
        <span className="flex items-center gap-1 text-xs text-status-danger">
          <AlertTriangle size={13} aria-hidden /> {issue}
        </span>
      )}
    </div>
  );
}

function BreakerSection({ title, panelId, fuses }: {
  title: string;
  panelId: string;
  fuses: FuseWithSockets[];
}) {
  const { overloaded, nearLimit } = countLoadIssues(fuses);
  return (
    <section>
      <div className="px-4 py-2 bg-surface border-y border-hairline">
        <h2 className="text-sm font-semibold text-ink">{title}</h2>
        <div className="mono text-xs text-ink-muted">
          {fuses.length} breaker{fuses.length !== 1 ? 's' : ''}
          <IssueCounts overloaded={overloaded} nearLimit={nearLimit} />
        </div>
      </div>
      <ul className="divide-y divide-hairline">
        {fuses.map((fuse) => (
          <li key={fuse.id}>
            <Link to={breakerUrl(panelId, fuse.id)} state={fromParent} className={clsx(listRow, 'pl-2')}>
              <SlotBadge fuse={fuse} />
              <div className="flex-1 min-w-0">
                <div className="text-base font-medium text-ink break-words">{breakerName(fuse)}</div>
                <div className="mono text-xs text-ink-muted">{ratingLabel(fuse)}</div>
                <BreakerLoad fuse={fuse} />
              </div>
              <ChevronRight size={16} className="text-ink-muted flex-shrink-0" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Search box that replaces the page's normal content with results while in use. */
function BreakerSearch({ panels, query, onQueryChange, linkState, children }: {
  panels: PanelWithRows[];
  query: string;
  onQueryChange: (query: string) => void;
  linkState?: typeof fromParent;
  children: ReactNode;
}) {
  const searching = query.trim() !== '';
  const hits = searching ? searchBreakers(panels, query) : [];
  return (
    <>
      <div className="p-4">
        <input
          type="search"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          aria-label="Find a breaker"
          placeholder="Breaker, slot, device or room"
          // iOS zooms the page when a focused field is smaller than 16px.
          className="input min-h-[44px] text-[16px]"
        />
        <p role="status" className="sr-only">
          {searching && `${hits.length} breaker${hits.length !== 1 ? 's' : ''} found`}
        </p>
      </div>
      {!searching && children}
      {searching && hits.length === 0 && <Note>No breakers match “{query.trim()}”.</Note>}
      {hits.length > 0 && (
        <ul className="divide-y divide-hairline border-t border-hairline">
          {hits.map(({ panel, fuse, matches }) => (
            <li key={fuse.id}>
              <Link to={breakerUrl(panel.id, fuse.id)} state={linkState} className={clsx(listRow, 'pl-2')}>
                <SlotBadge fuse={fuse} />
                <div className="flex-1 min-w-0">
                  <div className="text-base font-medium text-ink break-words">{breakerName(fuse)}</div>
                  <div className="text-xs text-ink-muted">
                    {[panel.name, panel.location].filter(Boolean).join(' · ')}
                  </div>
                  <div className="text-sm text-ink break-words">{matches.join(', ')}</div>
                </div>
                <ChevronRight size={16} className="text-ink-muted flex-shrink-0" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function PanelsPage() {
  const { data, error, refetch } = usePanels();
  const [query, setQuery] = useState('');
  // Cast: server list API returns panels with rows at runtime despite PanelWithFuses type
  const panels = data as unknown as PanelWithRows[] | undefined;

  let content: ReactNode;
  if (!panels) content = error ? <LoadError onRetry={refetch} /> : <Loading />;
  else if (panels.length === 0) content = <Note>No panels yet.</Note>;
  else {
    content = (
      <BreakerSearch panels={panels} query={query} onQueryChange={setQuery}>
        <ul className="divide-y divide-hairline border-t border-hairline">
          {panels.map((panel) => (
            <li key={panel.id}>
              <Link to={`/panels/${panel.id}`} state={fromParent} className={listRow}>
                <div className="flex-1 min-w-0">
                  <div className="text-base font-medium text-ink break-words">{panel.name}</div>
                  {(panel.parentFuseId || panel.location) && (
                    <div className="text-xs text-ink-muted">
                      {[panel.parentFuseId && 'Sub-panel', panel.location].filter(Boolean).join(' · ')}
                    </div>
                  )}
                  <PanelSummary panel={panel} />
                </div>
                <ChevronRight size={16} className="text-ink-muted flex-shrink-0" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </BreakerSearch>
    );
  }
  return <PhonePage title="Panels">{content}</PhonePage>;
}

function BreakerDetails({ fuse }: { fuse: FuseWithSockets }) {
  const { data: panels } = usePanels();
  // The API leaves subPanel out for breakers that are not in a row.
  const subPanel = fuse.subPanel ?? panels?.find((p) => p.parentFuseId === fuse.id);
  const groups = deviceGroups(fuse);
  const { totalWattage, maxWattage } = calculateFuseLoad(fuse);

  return (
    <>
      <div className="flex items-center gap-3 pl-2 pr-4 py-4 bg-surface border-b border-hairline">
        <SlotBadge fuse={fuse} />
        <div className="flex-1 min-w-0">
          <div className="mono text-sm text-ink">{ratingLabel(fuse)}</div>
          <div className="mono text-xs text-ink-muted">
            {formatWattage(totalWattage)}
            {maxWattage > 0 && ` of ${formatWattage(Math.round(maxWattage))}`}
          </div>
          <BreakerLoad fuse={fuse} />
        </div>
      </div>
      {subPanel && (
        <Link to={`/panels/${subPanel.id}`} className={clsx(listRow, 'border-b border-hairline')}>
          <span className="flex-1 min-w-0 text-base text-ink break-words">
            Feeds sub-panel <span className="font-medium">{subPanel.name}</span>
          </span>
          <ChevronRight size={16} className="text-ink-muted flex-shrink-0" aria-hidden />
        </Link>
      )}
      {groups.length === 0 && !subPanel && <Note>Nothing is mapped to this breaker yet.</Note>}
      {groups.map((group) => (
        <section key={group.id}>
          <h2 className="px-4 pt-4 pb-1 text-sm font-semibold text-ink break-words">
            {group.title}
            {group.room && <span className="font-normal text-ink-muted"> · {group.room}</span>}
          </h2>
          {group.devices.length === 0 ? (
            <p className="px-4 pb-2 text-sm text-ink-muted">No devices</p>
          ) : (
            <ul className="divide-y divide-hairline border-b border-hairline">
              {group.devices.map((device) => {
                const room = device.room?.name ?? group.room;
                return (
                  <li key={device.id} className="flex items-center gap-3 px-4 py-2 min-h-[44px]">
                    <div className="flex-1 min-w-0">
                      <div className="text-base text-ink break-words">{device.name}</div>
                      {room && <div className="text-xs text-ink-muted">{room}</div>}
                    </div>
                    <span className="mono text-sm text-ink-muted flex-shrink-0">
                      {device.estimatedWattage != null ? formatWattage(device.estimatedWattage) : '—'}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ))}
    </>
  );
}

function PanelPage({ id }: { id: string }) {
  const { data, error, refetch } = usePanel(id);
  const [searchParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const panel = data as unknown as PanelWithRows | undefined;
  const breakerId = searchParams.get('breaker');
  const toPanels = { to: '/', label: 'Back to panels' };

  if (error instanceof ApiError && error.status === 404) {
    return (
      <PhonePage title="Panel not found" back={toPanels}>
        <Note>This panel doesn't exist or has been deleted.</Note>
      </PhonePage>
    );
  }
  if (!panel) {
    return (
      <PhonePage title="Panel" back={toPanels}>
        {error ? <LoadError onRetry={refetch} /> : <Loading />}
      </PhonePage>
    );
  }

  if (breakerId) {
    const fuse = allFuses(panel).find((f) => f.id === breakerId);
    return (
      <PhonePage
        title={fuse ? breakerName(fuse) : 'Breaker not found'}
        back={{ to: `/panels/${id}`, label: `Back to ${panel.name}` }}
      >
        {fuse
          ? <BreakerDetails fuse={fuse} />
          : <Note>This breaker is no longer in {panel.name}.</Note>}
      </PhonePage>
    );
  }

  const unassigned = unassignedFuses(panel);
  return (
    <PhonePage title={panel.name} back={toPanels}>
      <BreakerSearch panels={[panel]} query={query} onQueryChange={setQuery} linkState={fromParent}>
        <div className="px-4 pb-3">
          {panel.location && <div className="text-xs text-ink-muted">{panel.location}</div>}
          <PanelSummary panel={panel} />
        </div>
        {panel.rows.length === 0 && unassigned.length === 0 && <Note>No breakers in this panel.</Note>}
        {panel.rows.map((row) => (
          <BreakerSection
            key={row.id}
            title={row.label || `Row ${row.position + 1}`}
            panelId={id}
            fuses={row.fuses}
          />
        ))}
        {unassigned.length > 0 && (
          <BreakerSection title="Not placed in a row" panelId={id} fuses={unassigned} />
        )}
      </BreakerSearch>
    </PhonePage>
  );
}

function PanelRoute() {
  const { id } = useParams<{ id: string }>();
  // Keyed so search text does not carry over into a sub-panel.
  return <PanelPage key={id} id={id!} />;
}

function LargerScreenPage({ title }: { title: string }) {
  return (
    <PhonePage title={title} back={{ to: '/', label: 'Back to panels' }}>
      <div className="p-6 text-center">
        <p className="text-base text-ink mb-4">Open on a larger screen to use {title.toLowerCase()}.</p>
        <Link to="/" className="btn-primary min-h-[44px]">Back to panels</Link>
      </div>
    </PhonePage>
  );
}

/** Read-only phone app. Uses the same URLs as the desktop app, so resizing keeps your place. */
export function PhoneList() {
  return (
    <Routes>
      <Route path="/" element={<PanelsPage />} />
      <Route path="/panels/:id" element={<PanelRoute />} />
      <Route path="/rooms" element={<LargerScreenPage title="Rooms" />} />
      <Route path="/settings" element={<LargerScreenPage title="Settings" />} />
      <Route path="*" element={<main className="p-4"><NotFoundPage /></main>} />
    </Routes>
  );
}
