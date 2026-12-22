'use client';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useI18n } from '@/i18n';

interface ProductsBulkDialogsProps {
  categories: { id: string; name: string }[];
  categoryOpen: boolean;
  marginOpen: boolean;
  categoryId: string;
  margin: string;
  onCategoryOpen: (open: boolean) => void;
  onMarginOpen: (open: boolean) => void;
  onCategoryId: (value: string) => void;
  onMargin: (value: string) => void;
  onConfirmCategory: () => void;
  onConfirmMargin: () => void;
}

export function ProductsBulkDialogs({
  categories,
  categoryOpen,
  marginOpen,
  categoryId,
  margin,
  onCategoryOpen,
  onMarginOpen,
  onCategoryId,
  onMargin,
  onConfirmCategory,
  onConfirmMargin,
}: ProductsBulkDialogsProps) {
  const { t } = useI18n();

  return (
    <>
      <Dialog open={categoryOpen} onOpenChange={onCategoryOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('products.bulk.category')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label>{t('products.field.category')}</Label>
            <Select value={categoryId || '__none__'} onValueChange={(v) => onCategoryId(v === '__none__' ? '' : v)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">{t('common.none')}</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>
                    {cat.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => onCategoryOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button onClick={onConfirmCategory}>{t('common.save')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={marginOpen} onOpenChange={onMarginOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t('products.bulk.margin')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label>{t('products.field.marginShort')}</Label>
            <Input type="number" min={0} step="0.1" value={margin} onChange={(e) => onMargin(e.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => onMarginOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button onClick={onConfirmMargin}>{t('common.save')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
