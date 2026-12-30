import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Download, Upload, FileJson, AlertCircle, CheckCircle } from 'lucide-react';
import { exportApi } from '@/api';
import { Button, Card, CardBody, CardHeader } from '@/components/ui';
import { PageHeader } from '@/components/layout/PageHeader';
import { MigrationCard } from '@/components/settings/MigrationCard';
import type { ImportResult } from '@fusemapper/shared';

const failedImport = (message: string): ImportResult => ({
  success: false,
  panelsImported: 0,
  fusesImported: 0,
  socketsImported: 0,
  devicesImported: 0,
  roomsImported: 0,
  errors: [message],
});

export function SettingsPage() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleExport = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const data = await exportApi.export();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fusemapper-export-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Export failed:', error);
      setExportError(error instanceof Error ? error.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;

    setImporting(true);
    setImportResult(null);

    try {
      const text = await file.text();
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        setImportResult(failedImport("This file isn't valid JSON. Choose a file exported from FuseMapper."));
        return;
      }
      setImportResult(await exportApi.import(data));
    } catch (error) {
      setImportResult(failedImport(error instanceof Error ? error.message : 'Import failed'));
    } finally {
      setImporting(false);
      input.value = '';
      // Also after a failure: part of the file may have been imported.
      queryClient.invalidateQueries();
    }
  };

  const importedSome = !!importResult && (
    importResult.panelsImported + importResult.fusesImported + importResult.socketsImported
      + importResult.devicesImported + importResult.roomsImported > 0
  );

  return (
    <>
      <PageHeader
        title="Settings"
        subtitle="Manage your FuseMapper data"
      />
    <div className="space-y-6 max-w-2xl p-6">

      <MigrationCard />

      {/* Export/Import */}
      <Card>
        <CardHeader title="Data Management" subtitle="Export or import your panel data" />
        <CardBody className="space-y-4">
          <div className="flex items-start gap-4 p-4 bg-gray-50 rounded-lg">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Download size={24} className="text-blue-600" />
            </div>
            <div className="flex-1">
              <h3 className="font-medium text-gray-900">Export Data</h3>
              <p className="text-sm text-gray-500 mb-3">
                Download all your panels, breakers, devices, and rooms as a JSON file.
              </p>
              <Button size="sm" onClick={handleExport} loading={exporting}>
                <FileJson size={16} />
                Export JSON
              </Button>
              {exportError && (
                <div className="flex items-start gap-2 mt-3 text-sm text-red-700">
                  <AlertCircle className="text-red-600 flex-shrink-0" size={16} />
                  <span>Export failed: {exportError}</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-start gap-4 p-4 bg-gray-50 rounded-lg">
            <div className="p-2 bg-green-100 rounded-lg">
              <Upload size={24} className="text-green-600" />
            </div>
            <div className="flex-1">
              <h3 className="font-medium text-gray-900">Import Data</h3>
              <p className="text-sm text-gray-500 mb-3">
                Import data from a previously exported JSON file. This will add to your
                existing data.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleImport}
                className="hidden"
              />
              <Button
                size="sm"
                variant="secondary"
                onClick={() => fileInputRef.current?.click()}
                loading={importing}
                icon={<FileJson size={16} />}
              >
                Import JSON
              </Button>
            </div>
          </div>

          {/* Import Result */}
          {importResult && (
            <div
              role={importResult.success ? 'status' : 'alert'}
              className={`flex items-start gap-3 p-4 rounded-lg ${
                importResult.success ? 'bg-green-50' : 'bg-red-50'
              }`}
            >
              {importResult.success ? (
                <CheckCircle className="text-green-600 flex-shrink-0" size={20} />
              ) : (
                <AlertCircle className="text-red-600 flex-shrink-0" size={20} />
              )}
              <div>
                <h3
                  className={`font-medium ${
                    importResult.success ? 'text-green-800' : 'text-red-800'
                  }`}
                >
                  {importResult.success
                    ? 'Import Successful'
                    : importedSome ? 'Some Items Could Not Be Imported' : 'Import Failed'}
                </h3>
                <div className="text-sm mt-1">
                  {(importResult.success || importedSome) && (
                    <ul className={`space-y-1 ${importResult.success ? 'text-green-700' : 'text-gray-700'}`}>
                      <li>Panels imported: {importResult.panelsImported}</li>
                      <li>Breakers imported: {importResult.fusesImported}</li>
                      <li>Sockets imported: {importResult.socketsImported}</li>
                      <li>Devices imported: {importResult.devicesImported}</li>
                      <li>Rooms imported: {importResult.roomsImported}</li>
                    </ul>
                  )}
                  {!importResult.success && (
                    <ul className="space-y-1 mt-1 text-red-700">
                      {importResult.errors.map((error, i) => (
                        <li key={i}>{error}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}
        </CardBody>
      </Card>

      {/* About */}
      <Card>
        <CardHeader title="About FuseMapper" />
        <CardBody>
          <p className="text-sm text-gray-600">
            FuseMapper is a self-hosted web application for visually mapping Norwegian and
            European fuse/breaker panels with drag-and-drop device assignment.
          </p>
          <p className="text-sm text-gray-500 mt-2">
            Version 1.0.0
          </p>
        </CardBody>
      </Card>
    </div>
    </>
  );
}
