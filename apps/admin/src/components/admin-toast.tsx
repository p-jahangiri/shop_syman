import { useEffect, useState } from 'react';
import Alert, { type AlertColor } from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';

export type AdminToastMessage = {
  id: number;
  message: string;
  severity: AlertColor;
  durationMs?: number;
};

type Listener = (toast: AdminToastMessage) => void;

const listeners = new Set<Listener>();
let nextId = 1;

export function notifyAdmin(
  message: string,
  severity: AlertColor = 'success',
  durationMs = 3600,
) {
  const payload: AdminToastMessage = { id: nextId++, message, severity, durationMs };
  listeners.forEach((listener) => listener(payload));
}

export function AdminToastHost() {
  const [current, setCurrent] = useState<AdminToastMessage | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handler: Listener = (toast) => {
      setCurrent(toast);
      setOpen(true);
    };
    listeners.add(handler);
    return () => {
      listeners.delete(handler);
    };
  }, []);

  if (!current) return null;
  return (
    <Snackbar
      key={current.id}
      open={open}
      autoHideDuration={current.durationMs ?? 3600}
      onClose={(_, reason) => {
        if (reason === 'clickaway') return;
        setOpen(false);
      }}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
    >
      <Alert
        severity={current.severity}
        variant="filled"
        onClose={() => setOpen(false)}
        sx={{ width: '100%', boxShadow: 4 }}
      >
        {current.message}
      </Alert>
    </Snackbar>
  );
}
