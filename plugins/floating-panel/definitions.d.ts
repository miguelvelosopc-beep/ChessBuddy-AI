export interface FloatingPanelPlugin {
  requestPermission(): Promise<{ granted: boolean; requested?: boolean }>;
  requestUsageAccess(): Promise<{ granted: boolean; requested?: boolean }>;
  checkUsageAccess(): Promise<{ granted: boolean }>;\n  checkBackgroundAccess(): Promise<{ granted: boolean }>;\n  requestBackgroundAccess(): Promise<{ granted: boolean; requested?: boolean }>;\n  openChessCom(): Promise<{ opened: boolean }>;
  start(): Promise<{ started: boolean; permissionRequired?: boolean }>;
  stop(): Promise<{ stopped: boolean }>;
  updateStatus(options: { text: string }): Promise<{ updated: boolean }>;
}
