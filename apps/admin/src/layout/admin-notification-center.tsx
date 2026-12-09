import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Badge from '@mui/material/Badge';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Popover from '@mui/material/Popover';
import Typography from '@mui/material/Typography';
import {
  ArrowUpLeft,
  Bell,
  CheckCircle2,
  Clock3,
  PackageCheck,
  Ticket,
  Warehouse,
} from 'lucide-react';
import {
  readDashboardCheques,
  readDashboardOrders,
  readDashboardStock,
  readDashboardTickets,
} from '../features/dashboard/admin-dashboard-data';
import { adminViewRevision } from '../auth/admin-view-authority';
import { canAccessAdminPage } from '../auth/admin-page-access';
import { navigation, type Page } from './admin-navigation';

const fa = new Intl.NumberFormat('fa-IR');

function canOpen(page: Page, permissions: readonly string[]) {
  const entry = navigation.find((item) => item.id === page);
  return !!entry && canAccessAdminPage(entry, permissions);
}

export function AdminNotificationCenter({
  accountId,
  permissions,
  stockLimit,
  onNavigate,
}: {
  accountId: string;
  permissions: readonly string[];
  stockLimit: number;
  onNavigate: (page: Page) => void;
}) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const open = Boolean(anchorEl);
  const revision = adminViewRevision();

  const canOrders = canOpen('orders', permissions);
  const canTickets = canOpen('tickets', permissions);
  const canInventory = canOpen('inventory', permissions);
  const canCheques = canOpen('credit-schedules', permissions);

  const ordersQ = useQuery({
    queryKey: ['admin', 'dashboard', accountId, revision, 'orders'],
    queryFn: ({ signal }) => readDashboardOrders(signal),
    enabled: canOrders,
    staleTime: 60_000,
    refetchInterval: 120_000,
    gcTime: 60_000,
  });
  const ticketsQ = useQuery({
    queryKey: ['admin', 'dashboard', accountId, revision, 'tickets'],
    queryFn: ({ signal }) => readDashboardTickets(signal),
    enabled: canTickets,
    staleTime: 60_000,
    refetchInterval: 120_000,
    gcTime: 60_000,
  });
  const stockQ = useQuery({
    queryKey: ['admin', 'dashboard', accountId, revision, 'inventory'],
    queryFn: ({ signal }) => readDashboardStock(signal),
    enabled: canInventory,
    staleTime: 60_000,
    refetchInterval: 120_000,
    gcTime: 60_000,
  });
  const chequesQ = useQuery({
    queryKey: ['admin', 'dashboard', accountId, revision, 'cheques'],
    queryFn: ({ signal }) => readDashboardCheques(signal),
    enabled: canCheques,
    staleTime: 60_000,
    refetchInterval: 120_000,
    gcTime: 60_000,
  });

  const pendingOrders =
    ordersQ.data?.items.filter((o) => o.state === 'Paid' || o.state === 'CreditApproved').length ??
    0;
  const openTickets = ticketsQ.data?.open ?? 0;
  const lowStock =
    stockQ.data?.items.filter((row) => row.available <= stockLimit).length ?? 0;
  const overdueCheques = chequesQ.data?.overdue ?? 0;

  const alerts = [
    canOrders && pendingOrders > 0
      ? {
          id: 'orders',
          page: 'orders' as Page,
          icon: PackageCheck,
          color: 'info.main',
          title: `${fa.format(pendingOrders)} سفارش در صف تکمیل و ارسال`,
          subtitle: 'سفارش‌های پرداخت‌شده یا تأیید چکی آمادهٔ آماده‌سازی',
        }
      : null,
    canTickets && openTickets > 0
      ? {
          id: 'tickets',
          page: 'tickets' as Page,
          icon: Ticket,
          color: 'primary.main',
          title: `${fa.format(openTickets)} تیکت نیازمند پاسخ`,
          subtitle: 'درخواست‌های باز پشتیبانی مشتریان',
        }
      : null,
    canCheques && overdueCheques > 0
      ? {
          id: 'cheques',
          page: 'credit-schedules' as Page,
          icon: Clock3,
          color: 'error.main',
          title: `${fa.format(overdueCheques)} چک سررسیدگذشته`,
          subtitle: 'نیازمند پیگیری در گزارش سررسید و گردش چک‌ها',
        }
      : null,
    canInventory && lowStock > 0
      ? {
          id: 'inventory',
          page: 'inventory' as Page,
          icon: Warehouse,
          color: 'warning.main',
          title: `${fa.format(lowStock)} تنوع کم‌موجود یا ناموجود`,
          subtitle: `موجودی آزاد تا ${fa.format(stockLimit)} واحد`,
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null);

  if (!canOrders && !canTickets && !canInventory && !canCheques) return null;

  const totalCount = pendingOrders + openTickets + overdueCheques + (lowStock > 0 ? 1 : 0);

  return (
    <>
      <button
        type="button"
        className="icon"
        aria-label={
          alerts.length
            ? `مرکز اعلان‌ها (${fa.format(alerts.length)} مورد نیازمند توجه)`
            : 'مرکز اعلان‌ها'
        }
        title="مرکز اعلان‌ها"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={(event) => setAnchorEl(event.currentTarget)}
      >
        <Badge
          badgeContent={totalCount > 99 ? '99+' : totalCount}
          color={overdueCheques > 0 ? 'error' : 'warning'}
          max={99}
          invisible={totalCount === 0}
        >
          <Bell size={18} aria-hidden="true" />
        </Badge>
      </button>
      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={() => setAnchorEl(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{
          paper: {
            sx: {
              width: 340,
              maxWidth: 'calc(100vw - 24px)',
              borderRadius: 2.5,
              mt: 1,
              overflow: 'hidden',
            },
          },
        }}
      >
        <Box
          sx={{
            px: 2,
            py: 1.5,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            اعلان‌ها و اقدام‌های فوری
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {alerts.length ? `${fa.format(alerts.length)} مورد فعال` : 'بدون هشدار'}
          </Typography>
        </Box>
        <Divider />
        {alerts.length ? (
          <List disablePadding>
            {alerts.map((item) => {
              const Icon = item.icon;
              return (
                <ListItemButton
                  key={item.id}
                  onClick={() => {
                    setAnchorEl(null);
                    onNavigate(item.page);
                  }}
                  sx={{ py: 1.25, px: 2, alignItems: 'flex-start', gap: 1 }}
                >
                  <ListItemIcon sx={{ minWidth: 32, mt: 0.25, color: item.color }}>
                    <Icon size={18} aria-hidden="true" />
                  </ListItemIcon>
                  <ListItemText
                    primary={
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {item.title}
                      </Typography>
                    }
                    secondary={
                      <Typography variant="caption" color="text.secondary">
                        {item.subtitle}
                      </Typography>
                    }
                  />
                  <ArrowUpLeft size={15} style={{ opacity: 0.6, marginTop: 4 }} aria-hidden="true" />
                </ListItemButton>
              );
            })}
          </List>
        ) : (
          <Box sx={{ py: 3.5, px: 2, textAlign: 'center', color: 'text.secondary' }}>
            <CheckCircle2 size={28} style={{ opacity: 0.65, marginBottom: 6 }} aria-hidden="true" />
            <Typography variant="body2">همهٔ صف‌های عملیاتی در وضعیت عادی هستند.</Typography>
          </Box>
        )}
        <Divider />
        <Box sx={{ p: 1, display: 'flex', justifyContent: 'flex-end' }}>
          <Button
            size="small"
            onClick={() => {
              setAnchorEl(null);
              onNavigate('dashboard');
            }}
          >
            مشاهدهٔ نمای کلی
          </Button>
        </Box>
      </Popover>
    </>
  );
}
