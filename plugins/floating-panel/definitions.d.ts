export interface FloatingPanelPlugin {
  requestPermission(): Promise<{ granted: boolean; requested?: boolean }>;
  start(): Promise<{ started: boolean; permissionRequired?: boolean }>;
  stop(): Promise<{ stopped: boolean }>;
  updateStatus(options: { text: string }): Promise<{ updated: boolean }>;
}
