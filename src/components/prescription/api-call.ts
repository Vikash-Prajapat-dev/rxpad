/** Calls the JSON API. A failure carries the error code, if the server sent one. */
export async function apiCall<T>(path: string, method: string, body?: object): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: body && { "content-type": "application/json" },
    body: body && JSON.stringify(body),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw new Error(result?.error?.code ?? "generic");
  return result as T;
}
