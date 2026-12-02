import { mockApiClient } from './mock';
import { HttpApiClient } from './http';
import type { ApiClient } from './client';

const apiUrl = import.meta.env.VITE_API_URL as string | undefined;
const useMockEnv = import.meta.env.VITE_USE_MOCK_API as string | undefined;

// Use mock by default unless VITE_API_URL is set and VITE_USE_MOCK_API is explicitly 'false'
export const isUsingMockApi = useMockEnv !== 'false' || !apiUrl;

export const apiClient: ApiClient = isUsingMockApi
  ? mockApiClient
  : new HttpApiClient(apiUrl as string);

export * from './client';
