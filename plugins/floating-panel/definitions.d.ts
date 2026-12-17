export interface FloatingPanelPlugin {
  requestPermission(): Promise<{ granted: boolean; requested?: boolean }>;
  requestUsageAccess(): Promise<{ granted: boolean; requested?: boolean }>;
  checkUsageAccess(): Promise<{ granted: boolean }>;
  checkBackgroundAccess(): Promise<{ granted: boolean }>;
  requestBackgroundAccess(): Promise<{ granted: boolean; requested?: boolean }>;
  openChessCom(): Promise<{ opened: boolean }>;
  start(): Promise<{ started: boolean; permissionRequired?: boolean }>;
  stop(): Promise<{ stopped: boolean }>;
  updateStatus(options: { text: string }): Promise<{ updated: boolean }>;\n  updatePanelResult(options: { status: string; detail: string }): Promise<{ updated: boolean }>;\n  addListener(eventName: "panelAnalyzeFen" | "panelAnalyzePgn" | "panelDepth" | "panelElo" | "panelHash" | "panelApplySettings", listenerFunc: (event: { value: string }) => void): Promise<{ remove: () => Promise<void> }>;
}
