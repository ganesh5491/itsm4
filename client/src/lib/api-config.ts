// Unified API Configuration - handles both local and production deployment
// Auto-detect production deployment based on URL path and hostname
const getApiBaseUrl = () => {
  if (typeof window !== 'undefined') {
    // Production deployment on cybaemtech.net - use cPanel wrapper endpoints
    if (window.location.hostname === 'cybaemtech.net' || 
        window.location.hostname === 'www.cybaemtech.net') {
      return '/itsm_app/php/api';
    }
    
    // Check if we're running in production deployment with /itsm_app/ path
    if (window.location.pathname.startsWith('/itsm_app/')) {
      return '/itsm_app/php/api';
    }
  }
  
  // Use environment variable if set, otherwise default to /api for local development
  return import.meta.env.VITE_API_BASE_URL || '/api';
};

// Get specific endpoint for production vs development
const getEndpointUrl = (endpoint: string): string => {
  const normalizedEndpoint = normalizeEndpoint(endpoint);
  const baseUrl = API_BASE_URL;
  
  // For production cPanel deployment, route specific endpoints to cPanel wrappers
  if (baseUrl.includes('/itsm_app/php/api')) {
    // Route tickets endpoints to cPanel wrapper
    if (normalizedEndpoint.startsWith('/tickets')) {
      return `${baseUrl}/tickets-cpanel.php${normalizedEndpoint.replace('/tickets', '')}`;
    }
    // Route users endpoints to cPanel wrapper  
    if (normalizedEndpoint.startsWith('/users')) {
      return `${baseUrl}/users-cpanel.php${normalizedEndpoint.replace('/users', '')}`;
    }
    // Route reports endpoints to cPanel wrapper
    if (normalizedEndpoint.startsWith('/reports')) {
      return `${baseUrl}/reports-cpanel.php${normalizedEndpoint.replace('/reports', '')}`;
    }
    // Other endpoints use direct PHP files
    return `${baseUrl}${normalizedEndpoint}.php`;
  }
  
  // For local development, use standard routing
  return `${baseUrl}${normalizedEndpoint}`;
};

export const API_BASE_URL = getApiBaseUrl();

// Utility function to ensure endpoint starts with '/'
const normalizeEndpoint = (endpoint: string): string => {
  return endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
};

export const apiRequest = async (
  method: string,
  endpoint: string,
  data?: unknown
): Promise<Response> => {
  const url = getEndpointUrl(endpoint);
  
  console.log(`[API] ${method} ${url}`, data);
  
  try {
    const headers: Record<string, string> = {};
    let body: any = undefined;
    
    // Set default accept header for all requests
    headers["Accept"] = "application/json, text/csv, text/plain, */*";
    
    if (data) {
      if (data instanceof FormData) {
        // For FormData, don't set Content-Type (let browser set it with boundary)
        body = data;
      } else {
        // For JSON data, set content type and stringify
        headers["Content-Type"] = "application/json";
        body = JSON.stringify(data);
      }
    }
    
    const res = await fetch(url, {
      method,
      headers,
      body,
      credentials: "include",
    });

    console.log(`[API] Response: ${res.status} ${res.statusText}`);

    if (!res.ok) {
      const text = await res.text();
      console.error(`[API] Error response:`, text);
      
      try {
        const errorData = JSON.parse(text);
        const error = new Error(`${res.status}: ${errorData.message || errorData.error || res.statusText}`);
        (error as any).response = { status: res.status, data: errorData };
        throw error;
      } catch (parseError) {
        // If not JSON, use the text as is
        throw new Error(`${res.status}: ${text || res.statusText}`);
      }
    }

    return res;
  } catch (error) {
    console.error(`[API] Request failed:`, error);
    throw error;
  }
};

export const apiGet = async (endpoint: string) => {
  const res = await apiRequest('GET', endpoint);
  return res.json();
};

export const apiPost = async (endpoint: string, data: unknown) => {
  const res = await apiRequest('POST', endpoint, data);
  return res.json();
};

export const apiPatch = async (endpoint: string, data: unknown) => {
  const res = await apiRequest('PATCH', endpoint, data);
  return res.json();
};

export const apiDelete = async (endpoint: string) => {
  const res = await apiRequest('DELETE', endpoint);
  return res.status === 204 ? null : res.json();
};

// Export a unified function that can handle all HTTP methods
export const apiCall = async (
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  endpoint: string,
  data?: unknown
): Promise<any> => {
  const res = await apiRequest(method, endpoint, data);
  return res.status === 204 ? null : res.json();
};