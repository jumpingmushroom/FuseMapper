import { useParams, useNavigate } from 'react-router-dom';
import { useRef, useState, useEffect } from 'react';
import { flushSync } from 'react-dom';
import { useReactToPrint } from 'react-to-print';
import { Package, X } from 'lucide-react';
import { ApiError } from '@/api/client';
import { usePanel, useUpdatePanel, usePanelHierarchy } from '@/hooks';
import { Button, Card, CardBody, LoadError, Modal, ModalActions, Input, Select } from '@/components/ui';
import { StickyStatusBar } from '@/components/ui/StickyStatusBar';
import { PanelTree } from '@/components/panel/PanelTree';
import { PrintableCircuitList, type PrintLanguage } from '@/components/panel/PrintableCircuitList';
import { DevicePalette } from '@/components/device/DevicePalette';
import { DndProvider } from '@/components/dnd/DndProvider';
import { COMMON_AMPERAGES, CURVE_TYPES } from '@fusemapper/shared';
import { getChipKind, getChipText, buildSegments, computePanelLoad } from './panel-summary';
import type { PanelWithRows } from '@fusemapper/shared';

const MAIN_AMPERAGES = [...COMMON_AMPERAGES, 125, 150, 175, 200, 225, 300, 400];

export function PanelEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [currentPanelId, setCurrentPanelId] = useState(id!);
  const { data: panel, isLoading, error, refetch } = usePanel(currentPanelId);
  const { data: hierarchy } = usePanelHierarchy(currentPanelId);
  const updatePanel = useUpdatePanel();
  const printRef = useRef<HTMLDivElement>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [printJob, setPrintJob] = useState({ language: 'no' as PrintLanguage, printedAt: new Date() });
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    mainBreakerAmperage: null as number | null,
    mainBreakerType: 'MAIN',
    mainBreakerPoles: 2,
    mainBreakerCurveType: '',
    mainBreakerManufacturer: '',
    mainBreakerModel: '',
    mainBreakerNotes: '',
    mainBreakerDeviceUrl: '',
    mainBreakerColor: '',
    mainBreakerIsActive: true,
  });

  useEffect(() => {
    if (id) setCurrentPanelId(id);
  }, [id]);

  const handleNavigateToSubPanel = (subPanelId: string) => {
    setCurrentPanelId(subPanelId);
    navigate(`/panels/${subPanelId}`);
  };

  const handleNavigateToPanel = (panelId: string) => {
    setCurrentPanelId(panelId);
    navigate(`/panels/${panelId}`);
  };

  const printCircuitList = useReactToPrint({
    content: () => printRef.current,
    documentTitle: panel?.name || 'Panel',
    pageStyle: `
      @page {
        margin: 1cm;
        size: A4;
      }
      @media print {
        body {
          margin: 0 !important;
          padding: 0 !important;
        }
      }
    `,
  });

  const handlePrint = (language: PrintLanguage) => {
    // The printout is a copy of the DOM, so the language must be rendered first.
    flushSync(() => setPrintJob({ language, printedAt: new Date() }));
    printCircuitList();
  };

  const handleOpenSettings = () => {
    if (panel) {
      setFormData({
        name: panel.name,
        location: panel.location || '',
        mainBreakerAmperage: panel.mainBreakerAmperage,
        mainBreakerType: panel.mainBreakerType || 'MAIN',
        mainBreakerPoles: panel.mainBreakerPoles || 2,
        mainBreakerCurveType: panel.mainBreakerCurveType || '',
        mainBreakerManufacturer: panel.mainBreakerManufacturer || '',
        mainBreakerModel: panel.mainBreakerModel || '',
        mainBreakerNotes: panel.mainBreakerNotes || '',
        mainBreakerDeviceUrl: panel.mainBreakerDeviceUrl || '',
        mainBreakerColor: panel.mainBreakerColor || '',
        mainBreakerIsActive: panel.mainBreakerIsActive ?? true,
      });
      setShowSettingsModal(true);
    }
  };

  const handleUpdateSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!panel) return;
    updatePanel.mutate({
      id: panel.id,
      data: {
        name: formData.name,
        location: formData.location || null,
        // Left out when it never was set, so editing the name does not touch it.
        mainBreakerAmperage: formData.mainBreakerAmperage ?? (panel.mainBreakerAmperage ? null : undefined),
        mainBreakerType: formData.mainBreakerType,
        mainBreakerPoles: formData.mainBreakerPoles,
        mainBreakerCurveType: formData.mainBreakerCurveType || null,
        mainBreakerManufacturer: formData.mainBreakerManufacturer || null,
        mainBreakerModel: formData.mainBreakerModel || null,
        mainBreakerNotes: formData.mainBreakerNotes || null,
        mainBreakerDeviceUrl: formData.mainBreakerDeviceUrl || null,
        mainBreakerColor: formData.mainBreakerColor || null,
        mainBreakerIsActive: formData.mainBreakerIsActive,
      },
    }, { onSuccess: () => setShowSettingsModal(false) });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  const notFound = error instanceof ApiError && error.status === 404;
  if (!panel && !notFound) return <LoadError onRetry={() => refetch()} />;

  if (!panel || notFound) {
    return (
      <Card>
        <CardBody className="text-center py-12">
          <h1 className="font-semibold text-gray-900 mb-2">Panel not found</h1>
          <p className="text-gray-500 mb-4">
            The panel you're looking for doesn't exist or has been deleted.
          </p>
          <Button onClick={() => navigate('/')}>Back to Dashboard</Button>
        </CardBody>
      </Card>
    );
  }

  const typedPanel = panel as unknown as PanelWithRows;
  const chipKind = getChipKind(typedPanel);
  const chipText = getChipText(typedPanel);
  const segments = buildSegments(typedPanel, hierarchy);
  const { totalKw, maxKw, loadPercent, loadStatus, overloadedCount, nearLimitCount, warningCount } =
    computePanelLoad(typedPanel);
  const showLoad = chipKind !== 'missing';

  const parentPanelId = hierarchy && hierarchy.length > 1
    ? hierarchy[hierarchy.length - 2]?.id
    : undefined;

  return (
    <DndProvider panelId={panel.id}>
      {/* Sticky Status Bar */}
      <StickyStatusBar
        segments={segments}
        onBack={() => parentPanelId ? handleNavigateToPanel(parentPanelId) : navigate('/')}
        mainChipKind={chipKind}
        mainChipText={chipText}
        onOpenPanelSettings={handleOpenSettings}
        onPrint={handlePrint}
        totalKw={showLoad ? totalKw : undefined}
        maxKw={showLoad ? maxKw : undefined}
        loadPercent={showLoad ? loadPercent : undefined}
        loadStatus={showLoad ? loadStatus : undefined}
        overloadedCount={overloadedCount}
        nearLimitCount={nearLimitCount}
        warningCount={warningCount}
      />

      {/* Bottom padding keeps the floating buttons clear of the last row */}
      <div className="p-6 pb-24">
        <h1 className="sr-only">{panel.name}</h1>
        {/* Editor Layout */}
        <div className="flex gap-6 relative">
          {/* Panel Tree */}
          <div className="flex-1 overflow-x-auto" ref={printRef}>
            <Card className="no-print">
              <CardBody className="p-6">
                <PanelTree
                  panel={typedPanel}
                  onNavigateToSubPanel={handleNavigateToSubPanel}
                />
              </CardBody>
            </Card>
            {/* Printable Circuit List (hidden on screen, shown when printing) */}
            <PrintableCircuitList panel={typedPanel} {...printJob} />
          </div>

          {/* Device Palette Sidebar - Desktop only */}
          {showPalette && (
            <div className="hidden lg:block w-80 flex-shrink-0 no-print">
              {/* Ends above the floating Devices button, so that never covers a preset */}
              <div className="sticky top-20 max-h-[calc(100vh-10.5rem)] overflow-y-auto p-1">
                <DevicePalette panelId={panel.id} />
              </div>
            </div>
          )}

          {/* Floating toggle for the device palette — desktop only */}
          <button
            type="button"
            onClick={() => setShowPalette(!showPalette)}
            aria-expanded={showPalette}
            className={`no-print hidden lg:inline-flex items-center gap-2 fixed bottom-6 right-6 z-30 px-4 py-2.5 rounded-full shadow-lg text-sm font-medium transition-colors focus-ring
              ${showPalette
                ? 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                : 'bg-blue-600 text-white hover:bg-blue-700'}
            `}
          >
            {showPalette ? <X size={18} aria-hidden /> : <Package size={18} aria-hidden />}
            {showPalette ? 'Hide devices' : 'Devices'}
          </button>
        </div>
      </div>

      {/* Settings Modal */}
      <Modal
        open={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        title="Panel Settings"
        size="lg"
      >
        <form onSubmit={handleUpdateSettings} className="space-y-4">
          <Input
            label="Panel Name"
            placeholder="Main Panel"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />
          <Input
            label="Location"
            placeholder="Garage, Basement, etc."
            value={formData.location}
            onChange={(e) => setFormData({ ...formData, location: e.target.value })}
          />

          <div className="border-t pt-4 mt-4">
            <h3 className="font-semibold text-gray-900 mb-3">Main Breaker Details</h3>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Type"
                  value={formData.mainBreakerType}
                  onChange={(e) => setFormData({ ...formData, mainBreakerType: e.target.value })}
                  placeholder="MAIN, MCB, etc."
                />
                <Select
                  label="Amperage"
                  value={formData.mainBreakerAmperage ?? ''}
                  onChange={(e) => setFormData({ ...formData, mainBreakerAmperage: e.target.value ? parseInt(e.target.value) : null })}
                  options={[{ value: '', label: 'Not set' }, ...MAIN_AMPERAGES.map((a) => ({ value: a, label: `${a}A` }))]}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Select
                  label="Curve Type"
                  value={formData.mainBreakerCurveType}
                  onChange={(e) => setFormData({ ...formData, mainBreakerCurveType: e.target.value })}
                  options={[
                    { value: '', label: 'None (typical for main breakers)' },
                    ...CURVE_TYPES.map((c) => ({ value: c.value || '', label: `${c.label} - ${c.description}` })),
                  ]}
                />
                <Select
                  label="Poles"
                  value={formData.mainBreakerPoles}
                  onChange={(e) => setFormData({ ...formData, mainBreakerPoles: parseInt(e.target.value) })}
                  options={[1, 2, 3, 4].map((p) => ({ value: p, label: `${p}-pole` }))}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <Input
                  label="Manufacturer"
                  placeholder="ABB, Schneider, Square D, etc."
                  value={formData.mainBreakerManufacturer}
                  onChange={(e) => setFormData({ ...formData, mainBreakerManufacturer: e.target.value })}
                />
                <Input
                  label="Model"
                  placeholder="QO142M200, etc."
                  value={formData.mainBreakerModel}
                  onChange={(e) => setFormData({ ...formData, mainBreakerModel: e.target.value })}
                />
              </div>

              <Input
                label="Device URL"
                placeholder="https://example.com/product"
                type="url"
                value={formData.mainBreakerDeviceUrl}
                onChange={(e) => setFormData({ ...formData, mainBreakerDeviceUrl: e.target.value })}
              />

              <Input
                label="Custom Color (optional)"
                type="color"
                value={formData.mainBreakerColor}
                onChange={(e) => setFormData({ ...formData, mainBreakerColor: e.target.value })}
              />

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
                <textarea
                  className="input min-h-[80px]"
                  placeholder="Any additional notes..."
                  value={formData.mainBreakerNotes}
                  onChange={(e) => setFormData({ ...formData, mainBreakerNotes: e.target.value })}
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="panelMainBreakerIsActive"
                  checked={formData.mainBreakerIsActive}
                  onChange={(e) => setFormData({ ...formData, mainBreakerIsActive: e.target.checked })}
                  className="rounded border-gray-300"
                />
                <label htmlFor="panelMainBreakerIsActive" className="text-sm text-gray-700">
                  Main breaker is active/on
                </label>
              </div>
            </div>
          </div>

          <ModalActions>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setShowSettingsModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={updatePanel.isPending}>
              Save Changes
            </Button>
          </ModalActions>
        </form>
      </Modal>
    </DndProvider>
  );
}
