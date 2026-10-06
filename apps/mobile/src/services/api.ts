import { Platform } from 'react-native';
import { ApiResponse, DiscoveryPostDto, UserDto } from '@nxtopp/shared';

// Android emulator routes host localhost to 10.0.2.2
const BASE_URL = Platform.OS === 'android' ? 'http://10.0.2.2:4000/api/v1' : 'http://localhost:4000/api/v1';

let authToken: string | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
};

export const getAuthToken = () => authToken;

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>)
  };

  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }

  const res = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers
  });

  const data = await res.json();
  return data as T;
}

export const MobileApi = {
  login: (credentials: any) =>
    request<ApiResponse<{ accessToken: string; refreshToken: string; user: UserDto }>>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials)
    }),

  getMe: () => request<ApiResponse<UserDto>>('/me'),

  getPosts: (params: { page?: number; limit?: number; search?: string; type?: string; categoryId?: string; mode?: string } = {}) => {
    const query = new URLSearchParams();
    if (params.page) query.append('page', params.page.toString());
    if (params.limit) query.append('limit', params.limit.toString());
    if (params.search) query.append('search', params.search);
    if (params.type) query.append('type', params.type);
    if (params.categoryId) query.append('categoryId', params.categoryId);
    if (params.mode) query.append('mode', params.mode);
    return request<ApiResponse<DiscoveryPostDto[]> & { meta?: any }>(`/posts?${query.toString()}`);
  },

  getPostById: (id: string) => request<ApiResponse<DiscoveryPostDto>>(`/posts/${id}`),

  submitPost: (payload: any) =>
    request<ApiResponse<DiscoveryPostDto> & { duplicateWarning?: any }>('/posts', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  updatePost: (id: string, payload: any) =>
    request<ApiResponse<DiscoveryPostDto>>(`/posts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),

  savePost: (id: string) =>
    request<ApiResponse<{ saved: boolean }>>(`/posts/${id}/save`, {
      method: 'POST'
    }),

  unsavePost: (id: string) =>
    request<ApiResponse<{ saved: boolean }>>(`/posts/${id}/save`, {
      method: 'DELETE'
    }),

  getSavedPosts: () => request<ApiResponse<Array<{ post: DiscoveryPostDto }>>>('/me/saved'),

  getMySubmissions: () => request<ApiResponse<DiscoveryPostDto[]>>('/me/submissions'),

  suggestUpdate: (id: string, payload: any) =>
    request<ApiResponse<any>>(`/posts/${id}/update-suggestion`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  reportPost: (id: string, payload: any) =>
    request<ApiResponse<any>>(`/posts/${id}/report`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),

  getCategories: () => request<ApiResponse<any[]>>('/categories')
};
