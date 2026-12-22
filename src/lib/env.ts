/** The claude.ai preview runs in a sandbox: no outside network, no Google redirect. */
export const PREVIEW = import.meta.env.MODE === 'artifact';
const conf = ((globalThis as any).TEMPO ?? {}) as { supabaseUrl?: string; supabaseKey?: string };
export const SUPABASE_URL = (conf.supabaseUrl || import.meta.env.VITE_SUPABASE_URL || '') as string;
export const SUPABASE_KEY = (conf.supabaseKey || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '') as string;
export const HAS_CLOUD = !PREVIEW && !!SUPABASE_URL && !!SUPABASE_KEY;

type ClaudeHost = { use(name: string): Promise<any> };
export const claudeHost = (): ClaudeHost | null => (globalThis as any).claude?.use ? (globalThis as any).claude : null;
