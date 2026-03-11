import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Settings, Printer, PanelRightOpen, PanelRightClose } from 'lucide-react';
import { useRef, useState, useEffect } from 'react';
import { useReactToPrint } from 'react-to-print';
import { usePanel, useUpdatePanel, usePanelHierarchy } from '@/hooks';
import { Button, Card, CardBody, Modal, Input, Select } from '@/components/ui';
import { PanelTree } from '@/components/panel/PanelTree';
import { PanelBreadcrumbs } from '@/components/panel/PanelBreadcrumbs';
import { PrintableCircuitList } from '@/components/panel/PrintableCircuitList';
import { DevicePalette } from '@/components/device/DevicePalette';
import { DndProvider } from '@/components/dnd/DndProvider';
import { COMMON_AMPERAGES, CURVE_TYPES } from '@fusemapper/shared';

export function PanelEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [currentPanelId, setCurrentPanelId] = useState(id!);
  const { data: panel, isLoading, error } = usePanel(currentPanelId);
  const { data: hierarchy } = usePanelHierarchy(currentPanelId);
  const updatePanel = useUpdatePanel();
  const printRef = useRef<HTMLDivElement>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    location: '',
    mainBreakerAmperage: 63,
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

  // Update current panel when URL changes
  useEffect(() => {
    if (id) {
      setCurrentPanelId(id);
    }
  }, [id]);

  const handleNavigateToSubPanel = (subPanelId: string) => {
    setCurrentPanelId(subPanelId);
    navigate(`/panels/${subPanelId}`);
  };

  const handleNavigateToPanel = (panelId: string) => {
    setCurrentPanelId(panelId);
    navigate(`/panels/${panelId}`);
  };

  const handlePrint = useReactToPrint({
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

  const handleOpenSettings = () => {
    if (panel) {
      setFormData({
        name: panel.name,
        location: panel.location || '',
        mainBreakerAmperage: panel.mainBreakerAmperage || 63,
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

  const handleUpdateSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!panel) return;

    await updatePanel.mutateAsync({
      id: panel.id,
      data: {
        name: formData.name,
        location: formData.location || undefined,
        mainBreakerAmperage: formData.mainBreakerAmperage,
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
    });
    setShowSettingsModal(false);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (error || !panel) {
    return (
      <Card>
        <CardBody className="text-center py-12">
          <h3 className="font-semibold text-gray-900 mb-2">Panel not found</h3>
          <p className="text-gray-500 mb-4">
            The panel you're looking for doesn't exist or has been deleted.
          </p>
          <Button onClick={() => navigate('/')}>Back to Dashboard</Button>
        </CardBody>
      </Card>
    );
  }

  return (
    <DndProvider panelId={panel.id}>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between no-print">
          <div className="flex items-center gap-4 flex-1">
            <Button variant="ghost" size="sm" onClick={() => navigate('/')} aria-label="Back to dashboard">
              <ArrowLeft size={18} />
            </Button>
            <div className="flex-1">
              <h1 className="text-2xl font-bold text-gray-900">{panel.name}</h1>
              {panel.location && (
                <p className="text-gray-500">{panel.location}</p>
              )}
              {panel.parentFuseId && panel.feedAmperage && (
                <p className="text-sm text-purple-600 font-medium">
                  Sub-Panel • {panel.feedAmperage}A Feed
                </p>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" size="sm" onClick={() => handlePrint()}>
              <Printer size={18} />
              Print
            </Button>
            <Button variant="ghost" size="sm" onClick={handleOpenSettings} aria-label="Panel settings">
              <Settings size={18} />
            </Button>
          </div>
        </div>

        {/* Breadcrumbs */}
        {hierarchy && hierarchy.length > 1 && (
          <PanelBreadcrumbs
            hierarchy={hierarchy}
            onNavigate={handleNavigateToPanel}
          />
        )}

        {/* Editor Layout */}
        <div className="flex gap-6 relative">
          {/* Panel Tree */}
          <div className="flex-1 overflow-x-auto" ref={printRef}>
            <Card className="no-print">
              <CardBody className="p-6">
                <PanelTree
                  panel={panel as any}
                  onNavigateToSubPanel={handleNavigateToSubPanel}
                />
              </CardBody>
            </Card>
            {/* Printable Circuit List (hidden on screen, shown when printing) */}
            <PrintableCircuitList panel={panel as any} />
          </div>

          {/* Device Palette Sidebar - Desktop */}
          {showPalette && (
            <div className="hidden lg:block w-80 flex-shrink-0 no-print">
              <div className="sticky top-6">
                <DevicePalette panelId={panel.id} />
              </div>
            </div>
          )}

          {/* Device Palette - Mobile overlay */}
          {showPalette && (
            <>
              <div
                className="lg:hidden fixed inset-0 bg-black/50 z-40"
                onClick={() => setShowPalette(false)}
              />
              <div className="lg:hidden fixed inset-x-0 bottom-0 z-50 bg-white rounded-t-2xl shadow-2xl max-h-[75vh] overflow-y-auto p-4 no-print">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold text-gray-900">Device Palette</h3>
                  <button
                    onClick={() => setShowPalette(false)}
                    className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg"
                    aria-label="Close device palette"
                  >
                    <PanelRightClose size={20} />
                  </button>
                </div>
                <DevicePalette panelId={panel.id} />
              </div>
            </>
          )}

          {/* Floating toggle button for device palette */}
          <button
            onClick={() => setShowPalette(!showPalette)}
            className={`no-print fixed bottom-6 right-6 z-30 p-3 rounded-full shadow-lg transition-colors
              ${showPalette
                ? 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                : 'bg-blue-600 text-white hover:bg-blue-700'}
            `}
            aria-label={showPalette ? 'Hide device palette' : 'Show device palette'}
          >
            {showPalette ? <PanelRightClose size={22} /> : <PanelRightOpen size={22} />}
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
                  value={formData.mainBreakerAmperage}
                  onChange={(e) => setFormData({ ...formData, mainBreakerAmperage: parseInt(e.target.value) })}
                  options={[...COMMON_AMPERAGES, 80, 100, 125, 150, 175, 200, 225, 300, 400].sort((a, b) => a - b).map((a) => ({ value: a, label: `${a}A` }))}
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

          <div className="flex justify-end gap-3 pt-4">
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
          </div>
        </form>
      </Modal>
    </DndProvider>
  );
}
