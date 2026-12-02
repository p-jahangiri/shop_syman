import {
  downloadPrivateTicketFile,
  type TicketDownloadTransport,
} from '@sayman/web-shared/lib/support/ticket-file-download.ts';
import { useCallback, useMemo, useState } from 'react';
import { Box, Button, Chip, Stack, Typography } from '@mui/material';
import { SlidersHorizontal } from 'lucide-react';
import { bindRealtimeTransport } from '@sayman/web-shared/lib/notifications/private-realtime-client.ts';
import { usePrivateRealtime } from '@sayman/web-shared/components/notifications/private-realtime';
import { isPrivateRealtimePath } from '@sayman/web-shared/lib/notifications/realtime-contract.ts';
import { api } from '../../api/api';
import { adminViewRevision } from '../../auth/admin-view-authority';
import { TicketWorkspace } from '@sayman/web-shared/components/support/ticket-workspace';
import { DynamicFieldCell } from '../../components/forms/dynamic-fields-form';
import { useDynamicEntityWorkspace } from '../../hooks/use-dynamic-entity-workspace';
import { adminTicketJournal } from '../../state/support/ticket-journal';
import { PublicQuestionReply, SuggestedProduct } from './shopping-reply-tools';
import '../../styles/customers/customer-service-workspace.css';
import '../../styles/support/support-inbox.css';
export function TicketsPage({
  viewerId,
  writable,
  canPickProduct,
  canPublishQuestion,
}: {
  viewerId: string;
  writable: boolean;
  canPickProduct: boolean;
  canPublishQuestion: boolean;
}) {
  const transport = useCallback(async (path: string, init: RequestInit = {}) => {
    if (!path.startsWith('/api/admin/support/')) throw Error('Invalid private support path');
    const revision = adminViewRevision(),
      raw = await api<unknown>(path.slice(4), init);
    if (revision !== adminViewRevision()) throw Error('Support authorization changed.');
    return raw;
  }, []);
  const binding = adminViewRevision();
  const realtimeTransport = useMemo(
    () =>
      bindRealtimeTransport(
        async (path, init) => {
          if (!isPrivateRealtimePath(path, init.method ?? 'GET', true))
            throw Error('Invalid private realtime path');
          return api<Response>(path.slice(4), init, 'response');
        },
        () => binding === adminViewRevision(),
      ),
    [binding],
  );
  const live = usePrivateRealtime(viewerId, '/api/admin/realtime', realtimeTransport);
  const download = useMemo<TicketDownloadTransport>(
    () => (path, id, metadata, signal) =>
      downloadPrivateTicketFile(
        (path, init) => api<Response>(path.slice(4), init, 'response'),
        () => binding === adminViewRevision(),
        path,
        id,
        metadata,
        signal,
        true,
      ),
    [binding],
  );
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const selectedRows = useMemo(
    () => (selectedTicketId ? [{ id: selectedTicketId }] : []),
    [selectedTicketId],
  );
  const dynamicWorkspace = useDynamicEntityWorkspace('ticket', selectedRows, (row) => row.id, {
    writable,
  });
  const selectedValues = selectedTicketId
    ? (dynamicWorkspace.valuesByRecord[selectedTicketId] ?? {})
    : {};
  const visibleDynamicFields = useMemo(
    () =>
      dynamicWorkspace.fields
        .filter((field) => field.isActive && field.showInTable)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [dynamicWorkspace.fields],
  );
  return (
    <div className="support-inbox-workspace">
      {dynamicWorkspace.hasDynamicFields && (
        <Box
          sx={{
            mb: 1.5,
            px: 2,
            py: 1.25,
            borderRadius: 2,
            border: '1px solid',
            borderColor: 'divider',
            bgcolor: 'background.paper',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 1.5,
          }}
        >
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              فیلدهای پویا تیکت
            </Typography>
            {selectedTicketId ? (
              visibleDynamicFields.length > 0 ? (
                visibleDynamicFields.map((field) => (
                  <Chip
                    key={field.fieldKey}
                    size="small"
                    variant="outlined"
                    label={
                      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                        <span>{field.labelFa}:</span>
                        <DynamicFieldCell field={field} value={selectedValues[field.fieldKey]} />
                      </Stack>
                    }
                  />
                ))
              ) : (
                <Typography variant="caption" color="text.secondary">
                  برای مشاهده یا ویرایش فیلدهای پویا روی دکمه کلیک کنید.
                </Typography>
              )
            ) : (
              <Typography variant="caption" color="text.secondary">
                یک تیکت را از فهرست انتخاب کنید تا فیلدهای پویا آن نمایش داده شود.
              </Typography>
            )}
          </Stack>
          <Button
            size="small"
            variant="outlined"
            startIcon={<SlidersHorizontal size={15} />}
            disabled={!selectedTicketId}
            onClick={() => {
              if (!selectedTicketId) return;
              dynamicWorkspace.openDynamicDrawer(
                { id: selectedTicketId },
                `تیکت #${selectedTicketId.slice(0, 8)}`,
              );
            }}
          >
            {writable ? 'ویرایش فیلدهای پویا' : 'مشاهده فیلدهای پویا'}
          </Button>
        </Box>
      )}
      <TicketWorkspace
        live={live}
        owner={viewerId}
        staff
        writable={writable}
        locale="fa"
        transport={transport}
        download={download}
        journal={adminTicketJournal}
        onSelect={setSelectedTicketId}
        replyTools={{
          suggestProduct: canPickProduct
            ? (selected, onSelect, disabled) => (
                <SuggestedProduct selected={selected} onSelect={onSelect} disabled={disabled} />
              )
            : undefined,
          publishQuestion: canPublishQuestion
            ? (ticket, first, refresh) => (
                <PublicQuestionReply
                  key={ticket.id}
                  ticket={ticket}
                  first={first}
                  viewerId={viewerId}
                  refresh={refresh}
                />
              )
            : undefined,
        }}
      />
      {dynamicWorkspace.drawerElement}
    </div>
  );
}
