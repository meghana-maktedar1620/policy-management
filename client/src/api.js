/**
 * @param {string} path
 * @param {RequestInit} [options]
 */
async function request(path, options) {
  let response;

  try {
    response = await fetch(path, options);
  } catch (error) {
    throw new Error('Could not reach the server');
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = Array.isArray(payload.errors) ? payload.errors.join(' ') : '';
    throw new Error(detail || payload.message || 'Request failed');
  }

  return payload.data;
}

/**
 * @param {File} file
 * @param {(percent: number) => void} onProgress
 */
export function uploadPolicies(file, onProgress) {
  return new Promise((resolve, reject) => {
    const body = new FormData();
    body.append('file', file);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/policies/upload');
    xhr.upload.onprogress = (event) => {
      if (!event.lengthComputable) return;
      onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      const payload = parseJson(xhr.responseText);
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(payload.data);
        return;
      }
      const detail = Array.isArray(payload.errors) ? payload.errors.join(' ') : '';
      reject(new Error(detail || payload.message || 'Upload failed'));
    };
    xhr.onerror = () => reject(new Error('Could not reach the server'));
    xhr.send(body);
  });
}

/**
 * @param {string} username
 */
export function searchPolicies(username) {
  const query = new URLSearchParams({ username });
  return request(`/api/policies/search?${query.toString()}`);
}

/**
 * @param {{ message: string, day: string, time: string }} values
 */
export function scheduleMessage(values) {
  return request('/api/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(values),
  });
}

export function fetchMessages() {
  return request('/api/messages');
}

export function aggregatePolicies() {
  return request('/api/policies/aggregate');
}

/**
 * @param {string} text
 */
function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch (error) {
    return {};
  }
}
