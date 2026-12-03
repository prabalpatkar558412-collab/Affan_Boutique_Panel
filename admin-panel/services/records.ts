export async function mutate(resource: string, input: unknown) {
  const response = await fetch(`/api/records/${resource}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Operation failed');
  return result;
}
