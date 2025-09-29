import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { useQuery } from "@tanstack/react-query";
import { getQueryFn } from "@/lib/queryClient";

function DebugAuthComponent() {
  const {
    data: user,
    error,
    isLoading,
    isError,
    status
  } = useQuery({
    queryKey: ["/auth.php"],
    queryFn: getQueryFn({ on401: "returnNull" }),
    retry: 1,
    retryDelay: 1000,
  });

  return (
    <div style={{ padding: '20px', fontFamily: 'monospace' }}>
      <h1>Auth Debug Page</h1>
      <div>
        <h2>Query Status:</h2>
        <p>Status: {status}</p>
        <p>Loading: {isLoading ? 'Yes' : 'No'}</p>
        <p>Error: {isError ? 'Yes' : 'No'}</p>
      </div>
      
      {error && (
        <div style={{ background: '#ffebee', padding: '10px', margin: '10px 0' }}>
          <h3>Error Details:</h3>
          <pre>{JSON.stringify(error, null, 2)}</pre>
        </div>
      )}
      
      {user && (
        <div style={{ background: '#e8f5e8', padding: '10px', margin: '10px 0' }}>
          <h3>User Data:</h3>
          <pre>{JSON.stringify(user, null, 2)}</pre>
        </div>
      )}
      
      {!isLoading && !user && !error && (
        <div style={{ background: '#fff3e0', padding: '10px', margin: '10px 0' }}>
          <h3>No user data (likely not authenticated)</h3>
        </div>
      )}
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <DebugAuthComponent />
    </QueryClientProvider>
  );
}

export default App;