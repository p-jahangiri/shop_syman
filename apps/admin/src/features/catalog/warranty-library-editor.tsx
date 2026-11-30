import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import Button from '@mui/material/Button';
import { X } from 'lucide-react';
import type { Catalog } from '../../types/types';
import { WarrantiesPage } from '../../pages/catalog/warranties';

export function WarrantyLibraryEditor({
  categories,
  onClose,
}: {
  categories: Catalog['categories'];
  onClose: () => void;
}) {
  return (
    <Dialog open fullWidth maxWidth="lg" onClose={onClose} aria-labelledby="warranty-library-title">
      <DialogTitle
        id="warranty-library-title"
        sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
      >
        <span>مدیریت جدولی الگوهای گارانتی کالاها</span>
        <Button size="small" onClick={onClose} startIcon={<X size={16} />}>
          بستن
        </Button>
      </DialogTitle>
      <DialogContent dividers sx={{ p: { xs: 1.5, md: 2.5 } }}>
        <WarrantiesPage catalog={{ categories } as Catalog} writable={true} />
      </DialogContent>
    </Dialog>
  );
}
