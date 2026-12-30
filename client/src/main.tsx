import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider, MutationCache } from '@tanstack/react-query';
import App from './App';
import './index.css';
import { roomKeys } from './hooks/useRooms';
import { useLastMutation } from './stores/lastMutation';

const queryClient = new QueryClient({
  // Global safety net: any mutation that rejects surfaces an error toast, so a
  // failed submit never leaves the UI silently stuck. Mutations with their own
  // onError run afterwards and can replace this with a more specific message.
  mutationCache: new MutationCache({
    // Rooms show counts of what is assigned to them, so any change can affect them.
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: roomKeys.all }); },
    onError: (error) => {
      const message = error instanceof Error ? error.message : 'Something went wrong';
      useLastMutation.getState().record({ kind: 'error', message });
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60, // 1 minute
      retry: 1,
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>
);
