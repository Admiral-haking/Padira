import { Box, Checkbox, FormControlLabel, Stack, TextField, Typography } from '@mui/material';

type BulkAttributeEditorProps = {
  attributeKey: string;
  attributeValue: string;
  multiple: boolean;
  disabled?: boolean;
  onKeyChange: (value: string) => void;
  onValueChange: (value: string) => void;
  onMultipleChange: (value: boolean) => void;
};

export function BulkAttributeEditor({
  attributeKey,
  attributeValue,
  multiple,
  disabled = false,
  onKeyChange,
  onValueChange,
  onMultipleChange,
}: BulkAttributeEditorProps) {
  return (
    <Box
      sx={{
        p: 1.5,
        borderRadius: 2,
        bgcolor: 'rgba(46, 125, 50, 0.06)',
        border: '1px solid',
        borderColor: 'success.200',
      }}
    >
      <Typography variant="subtitle2" sx={{ mb: 1 }}>
        مشخصهٔ مشترک برای همهٔ انتخاب‌ها
      </Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} gap={1}>
        <TextField
          size="small"
          label="کلید مشخصه"
          placeholder="مثلاً size یا material"
          value={attributeKey}
          onChange={(event) => onKeyChange(event.target.value)}
          disabled={disabled}
          fullWidth
        />
        <TextField
          size="small"
          label="مقدار"
          placeholder="مثلاً فری سایز یا چرم"
          value={attributeValue}
          onChange={(event) => onValueChange(event.target.value)}
          disabled={disabled}
          fullWidth
        />
        <FormControlLabel
          control={
            <Checkbox
              checked={multiple}
              onChange={(event) => onMultipleChange(event.target.checked)}
              disabled={disabled}
            />
          }
          label="چندمقداری"
          sx={{ minWidth: 120, m: 0 }}
        />
      </Stack>
      <Typography variant="caption" color="text.secondary">
        فقط همان کلید جایگزین یا اضافه می‌شود؛ در حالت چندمقداری، مقدارها را با ویرگول جدا کنید.
      </Typography>
    </Box>
  );
}
