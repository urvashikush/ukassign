const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:4000';

async function request(path, options = {}) {
  const res = await fetch(`${BACKEND_URL}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });
  if (!res.ok) {
    let err;
    try {
      err = await res.json();
    } catch {
      throw new Error(`Request failed with status ${res.status}`);
    }
    throw new Error(err.error || 'Request failed');
  }
  if (res.status === 204) return null;
  return res.json();
}

export function getAuthUrl() {
  return `${BACKEND_URL}/auth/airtable`;
}

export function fetchBases() {
  return request('/forms/airtable/bases');
}

export function fetchTables(baseId) {
  return request(`/forms/airtable/bases/${baseId}/tables`);
}

export function fetchFields(baseId, tableId) {
  return request(`/forms/airtable/bases/${baseId}/tables/${tableId}/fields`);
}

export function createForm(payload) {
  return request('/forms', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function listForms() {
  return request('/forms');
}

export function getForm(formId) {
  return request(`/forms/${formId}`);
}

export function submitForm(formId, answers) {
  return request(`/forms/${formId}/submit`, {
    method: 'POST',
    body: JSON.stringify({ answers }),
  });
}

export function fetchResponses(formId) {
  return request(`/forms/${formId}/responses`);
}


