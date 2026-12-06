// Clear any legacy insecure cloud table cache stored in browser localStorage on offline fallback
export async function handleStaticApiFallback(_url: string, _init?: RequestInit): Promise<Response | null> {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem('megafixa_cloud_tables');
    }
  } catch {
    // ignore storage errors
  }
  return null;
}
