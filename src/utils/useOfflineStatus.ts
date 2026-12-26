import { useState, useEffect } from 'react';

/**
 * Custom hook to track online/offline status
 * Listens to browser online/offline events and returns current status
 *
 * @returns boolean - true if online, false if offline
 */
export function useOfflineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}

export default useOfflineStatus;
