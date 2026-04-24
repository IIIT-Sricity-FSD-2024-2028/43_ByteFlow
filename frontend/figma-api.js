const FIGMA_API_BASE = 'https://api.figma.com/v1';
const FIGMA_FILE_KEY = 'i27CfOFaJJATCMsm7p9YjL';

let accessToken = null;

function setAccessToken(token) {
  accessToken = token;
}

async function fetchWithAuth(endpoint, options = {}) {
  if (!accessToken) {
    throw new Error('Figma access token not set. Call setAccessToken() first.');
  }

  const response = await fetch(`${FIGMA_API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'X-Figma-Token': accessToken,
      ...options.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`Figma API error: ${response.status} ${response.statusText}`);
  }

  return response.json();
}

async function getFile(fileKey = FIGMA_FILE_KEY) {
  return fetchWithAuth(`/files/${fileKey}`);
}

async function getFileImages(fileKey = FIGMA_FILE_KEY, ids, format = 'png', scale = 2) {
  const idsParam = Array.isArray(ids) ? ids.join(',') : ids;
  return fetchWithAuth(`/images/${fileKey}?ids=${idsParam}&format=${format}&scale=${scale}`);
}

async function getFileComponents(fileKey = FIGMA_FILE_KEY) {
  return fetchWithAuth(`/files/${fileKey}/components`);
}

async function getFileStyles(fileKey = FIGMA_FILE_KEY) {
  return fetchWithAuth(`/files/${fileKey}/styles`);
}

async function getNode(fileKey = FIGMA_FILE_KEY, nodeId) {
  return fetchWithAuth(`/files/${fileKey}/nodes?ids=${nodeId}`);
}

async function getComments(fileKey = FIGMA_FILE_KEY) {
  return fetchWithAuth(`/files/${fileKey}/comments`);
}

async function postComment(fileKey = FIGMA_FILE_KEY, message, clientId = null, clientCoord = null) {
  const body = { message };
  if (clientId && clientCoord) {
    body.client_metadata = { client_id: clientId, ...clientCoord };
  }
  return fetchWithAuth(`/files/${fileKey}/comments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

async function getMe() {
  return fetchWithAuth('/me');
}

export {
  FIGMA_FILE_KEY,
  setAccessToken,
  getFile,
  getFileImages,
  getFileComponents,
  getFileStyles,
  getNode,
  getComments,
  postComment,
  getMe,
};
