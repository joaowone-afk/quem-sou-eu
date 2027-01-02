export interface MockCall { url: string; headers: Record<string, string>; body: any }
export function mockApi(respond: (call: MockCall, n: number) => { status?: number; json?: unknown; text?: unknown; stop?: string }): Promise<{ url: string; calls: MockCall[]; close: () => void }>;
