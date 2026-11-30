import Autocomplete from '@mui/material/Autocomplete';
import TextField from '@mui/material/TextField';
import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import FormControlLabel from '@mui/material/FormControlLabel';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import type { Catalog } from '../../types/types';

export function TemplateCategories({
  categories,
  categoryIds,
  defaultCategoryIds,
  existingDefaults,
  disabled,
  onChange,
}: {
  categories: Catalog['categories'];
  categoryIds: string[];
  defaultCategoryIds: string[];
  existingDefaults: string[];
  disabled: boolean;
  onChange: (value: { categoryIds: string[]; defaultCategoryIds: string[] }) => void;
}) {
  const title = (id: string) => {
    const category = categories.find((c) => c.id === id);
    return category?.translations.find((t) => t.locale === 'fa')?.name || category?.slug || id;
  };
  const options = [
    ...new Set([...categoryIds, ...categories.filter((c) => c.isActive).map((c) => c.id)]),
  ];
  return (
    <Stack spacing={2}>
      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
        دسته‌های مرتبط و پیش‌فرض
      </Typography>
      <Autocomplete
        multiple
        disableCloseOnSelect
        disabled={disabled}
        options={options}
        value={categoryIds}
        getOptionDisabled={(id) => !categoryIds.includes(id) && categoryIds.length >= 32}
        getOptionLabel={title}
        onChange={(_, ids) =>
          onChange({
            categoryIds: ids,
            defaultCategoryIds: defaultCategoryIds.filter((id) => ids.includes(id)),
          })
        }
        renderInput={(params) => (
          <TextField
            {...params}
            label="دسته‌های مرتبط"
            placeholder="جست‌وجو و انتخاب دسته"
            helperText="این الگو در فرم کالاهای دسته‌های انتخاب‌شده در دسترس است."
          />
        )}
      />
      {categories.length === 0 && (
        <Alert severity="warning">
          فهرست دسته‌ها دریافت نشده است. پس از دریافت فهرست دوباره تلاش کنید.
        </Alert>
      )}
      {categoryIds.map((id) => (
        <Box
          key={id}
          sx={{
            px: 2,
            py: 1,
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 2,
            bgcolor: defaultCategoryIds.includes(id) ? 'action.selected' : 'background.default',
          }}
        >
          <FormControlLabel
            sx={{ m: 0, width: '100%', justifyContent: 'space-between', gap: 2 }}
            labelPlacement="start"
            label={
              <Stack>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {title(id)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {existingDefaults.includes(id)
                    ? 'با ذخیره، این الگو جایگزین پیش‌فرض قبلی دسته می‌شود.'
                    : 'برای تنوع‌های جدید این دسته پیشنهاد شود.'}
                </Typography>
              </Stack>
            }
            control={
              <Switch
                checked={defaultCategoryIds.includes(id)}
                disabled={disabled}
                onChange={(_, checked) =>
                  onChange({
                    categoryIds,
                    defaultCategoryIds: checked
                      ? [...defaultCategoryIds, id]
                      : defaultCategoryIds.filter((v) => v !== id),
                  })
                }
                slotProps={{ input: { 'aria-label': 'پیش‌فرض دسته ' + title(id) } }}
              />
            }
          />
        </Box>
      ))}
    </Stack>
  );
}
