import {
  Box,
  Card,
  CardContent,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { Eye } from 'lucide-react';
import type { DynamicFieldDefinition } from '../../api/contracts/dynamic-workspace-model';
import { DynamicFieldCell, DynamicFieldsForm } from '../../components/forms/dynamic-fields-form';

export function LivePreviewPanel({
  fields,
  values,
  onChange,
}: {
  fields: readonly DynamicFieldDefinition[];
  values: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}) {
  const tableFields = fields.filter((f) => f.showInTable);

  return (
    <Stack spacing={2}>
      <Card variant="outlined" sx={{ borderRadius: 3 }}>
        <CardContent>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
            <Eye size={17} />
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              پیش‌نمایش زندهٔ فرم
            </Typography>
          </Stack>
          <DynamicFieldsForm fields={fields} values={values} onChange={onChange} />
        </CardContent>
      </Card>

      {tableFields.length > 0 ? (
        <Card variant="outlined" sx={{ borderRadius: 3 }}>
          <CardContent>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
              پیش‌نمایش زندهٔ ستون‌های جدول
            </Typography>
            <Box sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    {tableFields.map((f) => (
                      <TableCell key={f.id}>{f.labelFa}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  <TableRow>
                    {tableFields.map((f) => (
                      <TableCell key={f.id}>
                        <DynamicFieldCell field={f} value={values[f.fieldKey]} />
                      </TableCell>
                    ))}
                  </TableRow>
                </TableBody>
              </Table>
            </Box>
          </CardContent>
        </Card>
      ) : null}
    </Stack>
  );
}
