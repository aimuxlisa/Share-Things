'use client';

import { RequireAuth } from '@/features/auth/RequireAuth';
import { ItemWizard } from '@/features/items/ItemWizard';

export default function NewItemPage() {
  return <RequireAuth>{() => <ItemWizard mode="create" />}</RequireAuth>;
}
