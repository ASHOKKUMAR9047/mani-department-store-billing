const getBaseUrl = () => {
  if (typeof window !== 'undefined') {
    const desktopUrl = (window as unknown as { shopsmartDesktop?: { apiBaseUrl?: string } }).shopsmartDesktop?.apiBaseUrl;
    if (desktopUrl) return desktopUrl;
  }
  return import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
};

const BASE_URL = getBaseUrl();

export async function apiRequest<T>(
  endpoint: string,
  options: {
    method?: string;
    body?: any;
    params?: Record<string, string | number | boolean | undefined>;
  } = {}
): Promise<T> {
  const { method = 'GET', body, params } = options;

  let url = `${BASE_URL}${endpoint}`;
  if (params) {
    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        searchParams.append(key, String(value));
      }
    });
    const queryString = searchParams.toString();
    if (queryString) {
      url += (url.includes('?') ? '&' : '?') + queryString;
    }
  }

  const token = localStorage.getItem('shopsmart_token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  let data: any = {};
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
  }

  if (response.status === 401) {
    if (endpoint === '/auth/login') {
      throw new Error(data.error || data.message || 'Invalid username or password.');
    }
    localStorage.removeItem('shopsmart_token');
    localStorage.removeItem('shopsmart_user');
    localStorage.removeItem('shopsmart_shop_name');
    localStorage.removeItem('shopsmart_shop_id');
    window.dispatchEvent(new Event('shopsmart:unauthorized'));
    throw new Error('Session expired. Please log in again.');
  }

  if (!response.ok) {
    const errorMsg = data.message || data.error || `Request failed with status ${response.status}`;
    throw new Error(errorMsg);
  }

  return data as T;
}

