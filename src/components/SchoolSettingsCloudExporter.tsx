import React from 'react';

export interface SchoolSettingsExportSnapshot {
  schemaVersion: number;
  exportedAt: string;
  school_id: number;
  schoolInfo: Record<string, any>;
}

export interface SchoolSettingsCloudExporterProps {
  mode?: 'headless' | 'panel';
  intervalMs?: number;
  onRestored?: () => void;
}

export async function exportSchoolSettingsToFirestore(
  _schoolId: number,
  _options: { force?: boolean; throwOnError?: boolean } = {}
): Promise<{ exported: boolean; skipped?: boolean; hash?: string }> {
  return { exported: false, skipped: true };
}

export const SchoolSettingsCloudExporter: React.FC<SchoolSettingsCloudExporterProps> = () => {
  return null;
};

export default SchoolSettingsCloudExporter;
