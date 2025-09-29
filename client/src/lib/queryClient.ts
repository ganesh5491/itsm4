import { QueryClient, QueryFunction } from "@tanstack/react-query";

// Environment-aware API configuration
const isProdDomain = /(^|\.)cybaemtech\.(net|com)$/i.test(window.location.hostname);
const forcePhpBackend = import.meta.env.VITE_USE_PHP_BACKEND === 'true';

// Production PHP base URL
const PRODUCTION_PHP_BASE = 'https://cybaemtech.net/itsm_app/php';

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

// Simplified backend detection - no more async issues
function getBackendType(): 'node' | 'php' {
  if (isProdDomain) {
    console.log('✅ Production domain detected - using PHP backend');
    return 'php';
  }

  if (forcePhpBackend) {
    console.log('🔧 PHP backend forced via environment');
    return 'php';
  }

  console.log('🔧 Development environment - using Node.js backend');
  return 'node';
}

function getApiUrl(endpoint: string): string {
  const backend = getBackendType();

  console.log('🔍 URL Transform:', {
    endpoint,
    backend,
    hostname: window.location.hostname,
    isProdDomain
  });

  // Special handling for auth endpoints first
  if (endpoint === '/api/user' || endpoint === 'api/user') {
    if (backend === 'php') {
      const finalUrl = `${PRODUCTION_PHP_BASE}/api/auth.php`;
      console.log('🔐 Transformed user auth endpoint:', finalUrl);
      return finalUrl;
    }
    // For Node.js backend, use the standard endpoint
    console.log('🔐 Using Node.js auth endpoint:', endpoint);
    return endpoint;
  }

  // For production PHP backend
  if (backend === 'php' && isProdDomain) {
    // Clean the endpoint
    let phpEndpoint = endpoint.startsWith('/') ? endpoint.substring(1) : endpoint;

    console.log('🔧 Cleaned endpoint:', phpEndpoint);

    // Prevent double transformation
    if (phpEndpoint.includes('.php')) {
      const finalUrl = `${PRODUCTION_PHP_BASE}/${phpEndpoint}`;
      console.log('🔧 Already PHP endpoint:', finalUrl);
      return finalUrl;
    }

    // Handle specific API patterns with priority order

    // 1. Handle query parameter endpoints first (highest priority)
    if (phpEndpoint.includes('api/tickets?')) {
      phpEndpoint = phpEndpoint.replace('api/tickets?', 'api/tickets.php?');
      console.log('🔧 Transformed tickets query:', phpEndpoint);
    } else if (phpEndpoint.includes('api/users?')) {
      phpEndpoint = phpEndpoint.replace('api/users?', 'api/users.php?');
      console.log('🔧 Transformed users query:', phpEndpoint);
    } else if (phpEndpoint.includes('api/categories?')) {
      phpEndpoint = phpEndpoint.replace('api/categories?', 'api/categories.php?');
      console.log('🔧 Transformed categories query:', phpEndpoint);
    }

    // 2. Handle exact API endpoints (second priority)
    else if (phpEndpoint === 'api/tickets') {
      phpEndpoint = 'api/tickets.php';
      console.log('🔧 Transformed tickets base:', phpEndpoint);
    } else if (phpEndpoint === 'api/users') {
      phpEndpoint = 'api/users.php';
      console.log('🔧 Transformed users base:', phpEndpoint);
    } else if (phpEndpoint === 'api/categories') {
      phpEndpoint = 'api/categories.php';
      console.log('🔧 Transformed categories base:', phpEndpoint);
    } else if (phpEndpoint === 'api/dashboard') {
      phpEndpoint = 'api/dashboard.php';
      console.log('🔧 Transformed dashboard:', phpEndpoint);
    } else if (phpEndpoint === 'api/auth') {
      phpEndpoint = 'api/auth.php';
      console.log('🔧 Transformed auth:', phpEndpoint);
    } else if (phpEndpoint === 'api/login') {
      phpEndpoint = 'api/auth.php?action=login';
      console.log('🔧 Transformed login:', phpEndpoint);
    } else if (phpEndpoint === 'api/logout') {
      phpEndpoint = 'api/auth.php?action=logout';
      console.log('🔧 Transformed logout:', phpEndpoint);
    } else if (phpEndpoint === 'api/register') {
      phpEndpoint = 'api/auth.php?action=register';
      console.log('🔧 Transformed register:', phpEndpoint);
    } else if (phpEndpoint === 'api/reports' || phpEndpoint.startsWith('api/reports?')) {
      phpEndpoint = phpEndpoint.replace('api/reports', 'api/reports.php');
      console.log('🔧 Transformed reports:', phpEndpoint);
    }

    // 3. Handle special API endpoints with specific patterns
    else if (phpEndpoint === 'api/tickets/my') {
      phpEndpoint = 'api/tickets.php?user=my';
      console.log('🔧 Transformed my tickets:', phpEndpoint);
    } else if (phpEndpoint.includes('api/auth?action=')) {
      phpEndpoint = phpEndpoint.replace('api/auth', 'api/auth.php');
      console.log('🔧 Transformed auth action:', phpEndpoint);
    }

    // 4. Handle any remaining REST-style patterns (should not happen with our fixes)
    else if (phpEndpoint.match(/^api\/tickets\/\d+$/)) {
      console.warn('⚠️ Found REST-style tickets endpoint, this should not happen:', phpEndpoint);
      phpEndpoint = phpEndpoint.replace(/^api\/tickets\/(\d+)$/, 'api/tickets.php?id=$1');
      console.log('🔧 Transformed REST tickets:', phpEndpoint);
    } else if (phpEndpoint.match(/^api\/users\/\d+$/)) {
      console.warn('⚠️ Found REST-style users endpoint, this should not happen:', phpEndpoint);
      phpEndpoint = phpEndpoint.replace(/^api\/users\/(\d+)$/, 'api/users.php?id=$1');
      console.log('🔧 Transformed REST users:', phpEndpoint);
    } else if (phpEndpoint.match(/^api\/categories\/\d+$/)) {
      console.warn('⚠️ Found REST-style categories endpoint, this should not happen:', phpEndpoint);
      phpEndpoint = phpEndpoint.replace(/^api\/categories\/(\d+)$/, 'api/categories.php?id=$1');
      console.log('🔧 Transformed REST categories:', phpEndpoint);
    }

    // 5. If no transformation happened, log it for debugging
    else {
      console.warn('⚠️ No transformation applied to:', phpEndpoint);
    }

    const finalUrl = `${PRODUCTION_PHP_BASE}/${phpEndpoint}`;
    console.log('🔧 Final transformed URL:', finalUrl);
    return finalUrl;
  }

  // For development or Node.js backend
  console.log('🔧 Using Node.js endpoint:', endpoint);
  return endpoint;
}

// Make sure this function is properly exported
export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
  isBlob: boolean = false
): Promise<Response> {
  // Detect backend type before making request
  const backend = getBackendType();
  const fullUrl = url.startsWith('/') ? getApiUrl(url) : url;

  // Enhanced logging for auth requests
  console.log('🔐 Auth Debug:', {
    url,
    fullUrl,
    backend,
    method,
    isAuthEndpoint: url.includes('user') || url.includes('auth')
  });

  // Handle different data types properly
  let headers: Record<string, string> = {};
  let body: BodyInit | undefined;

  if (data instanceof FormData) {
    // Don't set Content-Type for FormData - browser will set it with boundary
    body = data;
  } else if (data instanceof Blob || data instanceof File) {
    // Handle file uploads
    body = data;
  } else if (data) {
    // JSON data
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(data);
  }

  const res = await fetch(fullUrl, {
    method,
    headers,
    body,
    credentials: "include",
  });

  // Don't throw for blob responses - let the caller handle it
  if (!isBlob) {
    await throwIfResNotOk(res);
  }

  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";

export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    // Ensure backend is detected before making query
    const backend = getBackendType();

    const url = queryKey[0] as string;
    const fullUrl = url.startsWith('/') ? getApiUrl(url) : url;

    console.log('🔐 Query Debug:', {
      url,
      fullUrl,
      backend,
      isAuthQuery: url.includes('user') || url.includes('auth')
    });

    const res = await fetch(fullUrl, {
      credentials: "include",
    });

    // Enhanced 401 handling for auth endpoints
    if (res.status === 401) {
      console.log('🔐 401 Unauthorized detected for:', url);

      if (unauthorizedBehavior === "returnNull") {
        console.log('🔐 Returning null for 401');
        return null;
      }

      // For auth endpoints, return null instead of throwing
      if (url.includes('/api/user') || url.includes('/api/auth')) {
        console.log('🔐 Auth endpoint - returning null instead of throwing');
        return null;
      }
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

// Authentication status checker
export async function checkAuthStatus(): Promise<boolean> {
  try {
    const backend = getBackendType();
    const authUrl = getApiUrl('/api/user');

    console.log('🔐 Checking auth status:', { backend, authUrl });

    const res = await fetch(authUrl, {
      credentials: "include",
    });

    const isAuthenticated = res.status === 200;
    console.log('🔐 Auth status:', isAuthenticated);

    return isAuthenticated;
  } catch (error) {
    console.log('🔐 Auth check failed:', error);
    return false;
  }
}

// Custom query function for auth endpoints
export const authQueryFn: QueryFunction<any> = async ({ queryKey }) => {
  return getQueryFn({ on401: "returnNull" })({ queryKey });
};

// Custom query function for non-auth endpoints
export const defaultQueryFn: QueryFunction<any> = async ({ queryKey }) => {
  return getQueryFn({ on401: "throw" })({ queryKey });
};

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: async ({ queryKey }) => {
        const url = queryKey[0] as string;

        // Special handling for auth queries - return null instead of throwing on 401
        if (url.includes('/api/user') || url.includes('/api/auth')) {
          console.log('🔐 Using auth query handler for:', url);
          return authQueryFn({ queryKey });
        }

        // Default behavior for other queries
        return defaultQueryFn({ queryKey });
      },
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});

// Export everything explicitly to avoid module issues
export default {
  apiRequest,
  getQueryFn,
  checkAuthStatus,
  authQueryFn,
  defaultQueryFn,
  queryClient
};