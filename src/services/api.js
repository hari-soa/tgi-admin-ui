import axios from "axios";
import { DEMO_TOKEN } from "../demo/demoConfig";
import { runDemoOperation } from "../demo/demoOperations";

const API_PREFIX = "/api/v1";
const DEFAULT_PROTOCOL = "https://";

const normalizeApiUrl = (configuredUrl) => {
  if (!configuredUrl) {
    return configuredUrl;
  }

  const trimmedUrl = configuredUrl.trim();
  const completeUrl = trimmedUrl.includes("://")
    ? trimmedUrl
    : `${DEFAULT_PROTOCOL}${trimmedUrl}`;
  return `${new URL(completeUrl).origin}${API_PREFIX}`;
};

const PRIMARY_API_URL = normalizeApiUrl(import.meta.env.VITE_API_URL);
const FALLBACK_API_URL = normalizeApiUrl(
  import.meta.env.VITE_API_FALLBACK_URL,
);
const TOKEN_STORAGE_KEY = "token";
const REQUEST_TIMEOUT_MS = 15000;
const PRIMARY_PROBE_TIMEOUT_MS = 5000;
const UNAVAILABLE_SERVER_STATUSES = [502, 503, 504];
const SPECIFICATION_PATH = "/spec";
const HTTP_METHODS = ["get", "post", "put", "patch", "delete"];

export const CONNECTION_ERROR_MESSAGE =
  "Pas de connexion, veuillez réessayer";

export class ConnectionError extends Error {
  constructor() {
    super(CONNECTION_ERROR_MESSAGE);
    this.name = "ConnectionError";
  }
}

const getAuthToken = () => localStorage.getItem(TOKEN_STORAGE_KEY);

const isDemoSession = () => getAuthToken() === DEMO_TOKEN;

export const setAuthToken = (token) => {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
};

const httpClient = axios.create({
  baseURL: PRIMARY_API_URL,
  timeout: REQUEST_TIMEOUT_MS,
  headers: { "Content-Type": "application/json" },
});

httpClient.interceptors.request.use((requestConfig) => {
  const token = getAuthToken();
  if (token) {
    requestConfig.headers.Authorization = `Bearer ${token}`;
  }
  return requestConfig;
});

const buildServerErrorMessage = (responseBody, fallbackMessage) => {
  const validationDetails = responseBody?.errors
    ?.map((error) => `${error.field}: ${error.message}`)
    .join(", ");
  const message = responseBody?.message || fallbackMessage;
  return validationDetails ? `${message} (${validationDetails})` : message;
};

httpClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      !error.response ||
      UNAVAILABLE_SERVER_STATUSES.includes(error.response.status)
    ) {
      specificationCache.request = null;
      return Promise.reject(new ConnectionError());
    }
    return Promise.reject(
      new Error(
        buildServerErrorMessage(error.response.data, error.response.statusText),
      ),
    );
  },
);

const specificationCache = { request: null };

const indexOperations = (specification) =>
  Object.fromEntries(
    Object.entries(specification.paths).flatMap(([path, pathItem]) =>
      HTTP_METHODS.filter((method) => pathItem[method]).map((method) => [
        pathItem[method].operationId,
        { path, method },
      ]),
    ),
  );

const fetchSpecification = async (baseUrl, timeout) => {
  const response = await httpClient.get(SPECIFICATION_PATH, {
    baseURL: baseUrl,
    timeout,
  });
  httpClient.defaults.baseURL = baseUrl;
  return response.data;
};

const fetchFromAvailableServer = async () => {
  if (!FALLBACK_API_URL) {
    return fetchSpecification(PRIMARY_API_URL, REQUEST_TIMEOUT_MS);
  }

  try {
    return await fetchSpecification(PRIMARY_API_URL, PRIMARY_PROBE_TIMEOUT_MS);
  } catch {
    return fetchSpecification(FALLBACK_API_URL, REQUEST_TIMEOUT_MS);
  }
};

const loadOperations = () => {
  if (!specificationCache.request) {
    specificationCache.request = fetchFromAvailableServer()
      .then(indexOperations)
      .catch((error) => {
        specificationCache.request = null;
        throw error;
      });
  }
  return specificationCache.request;
};

const fillPathParameters = (path, pathParams) =>
  path.replace(/\{(\w+)\}/g, (_match, name) =>
    encodeURIComponent(pathParams[name]),
  );

export const callOperation = async (
  operationId,
  { pathParams = {}, query, body } = {},
) => {
  if (isDemoSession()) {
    return runDemoOperation(operationId, { pathParams, query });
  }

  const operations = await loadOperations();
  const operation = operations[operationId];

  if (!operation) {
    throw new Error(`Opération inconnue dans la spécification : ${operationId}`);
  }

  const response = await httpClient.request({
    url: fillPathParameters(operation.path, pathParams),
    method: operation.method,
    params: query,
    data: body,
  });

  return response.data?.data ?? null;
};
