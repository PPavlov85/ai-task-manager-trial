const NETWORK_ERROR = 'Unable to reach the server. Please try again.';
const FAILURE_ERROR = 'Calculation failed. Please try again.';
const RESPONSE_ERROR = 'Unexpected server response.';

// Returns undefined when the body cannot be read or is not valid JSON.
async function readJson(response) {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

export function createApiClient(fetchImpl = (...args) => globalThis.fetch(...args)) {
  async function calculate({ operation, a, b }) {
    let response;
    try {
      response = await fetchImpl('/api/calculate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ operation, a, b }),
      });
    } catch {
      throw new Error(NETWORK_ERROR);
    }

    const data = await readJson(response);

    if (!response.ok) {
      const message = data?.error;
      throw new Error(typeof message === 'string' && message !== '' ? message : FAILURE_ERROR);
    }

    // Number.isFinite also rejects missing and non-numeric values.
    if (!Number.isFinite(data?.result)) {
      throw new Error(RESPONSE_ERROR);
    }

    return data.result;
  }

  return { calculate };
}
