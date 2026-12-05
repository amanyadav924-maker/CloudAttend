import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import { loadData, removeRecord, saveAttendance, saveRecord } from '../services/dataService.js';

const DataContext = createContext(null);
const emptyData = { users: [], students: [], faculty: [], subjects: [], attendance: [] };

export function DataProvider({ children }) {
  const { user } = useAuth();
  const [data, setData] = useState(emptyData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const requestId = useRef(0);

  const refresh = useCallback(async () => {
    if (!user) return;
    const request = ++requestId.current;
    setLoading(true);
    setError('');
    try {
      const next = await loadData(user);
      if (request === requestId.current) setData(next);
    } catch (cause) {
      if (request === requestId.current) setError(cause.message || 'Could not load CloudAttend data.');
    } finally {
      if (request === requestId.current) setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      requestId.current += 1;
      setData(emptyData);
      setError('');
      setLoading(false);
      return;
    }
    refresh();
    return () => { requestId.current += 1; };
  }, [user, refresh]);

  const save = useCallback(async (type, value, id) => {
    const result = await saveRecord(type, value, id);
    await refresh();
    return result;
  }, [refresh]);

  const remove = useCallback(async (type, id) => {
    await removeRecord(type, id);
    await refresh();
  }, [refresh]);

  const saveMarks = useCallback(async (records) => {
    await saveAttendance(records);
    await refresh();
  }, [refresh]);

  const value = useMemo(() => ({ ...data, loading, error, refresh, save, remove, saveMarks }), [data, loading, error, refresh, save, remove, saveMarks]);
  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  return useContext(DataContext);
}
