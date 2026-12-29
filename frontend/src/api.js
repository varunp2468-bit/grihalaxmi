let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

/** GET when no payload is given, otherwise POST as JSON. Throws Error(message) on failure. */
export async function api(path, payload) {
  const options = payload === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  };
  let response;
  try { response = await fetch('/api/' + path, options); }
  catch { throw new Error('Cannot reach the server. Is the Node server running?'); }
  const result = await response.json().catch(() => ({}));
  if (response.status === 401 && path !== 'login' && path !== 'setup') onUnauthorized();
  if (!response.ok) throw new Error(result.error || 'Request failed.');
  return result;
}
