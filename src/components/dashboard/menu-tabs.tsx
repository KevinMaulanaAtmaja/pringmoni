'use client';

import { useState } from 'react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DashboardPage } from '@/components/ui/dashboard-page';
import { MenuManagement } from '@/components/dashboard/menu-management';
import { VoucherManagement } from '@/components/dashboard/voucher-management';
import { TagMenuManagement } from '@/components/dashboard/tag-menu-management';
import { UtensilsCrossed, Ticket, Tags } from 'lucide-react';

/**
 * Halaman Menu memuat dua tab: pengelolaan menu dan pengelolaan voucher.
 * TabsList diletakkan sejajar dengan header (di atas tombol Tambah) agar tidak
 * memakan ruang vertikal tersendiri. Voucher bukan item sidebar terpisah.
 */
export function MenuTabs() {
  const [tab, setTab] = useState('menu');

  const tabs = (
    <TabsList className="rounded-xl border border-border bg-muted p-1">
      <TabsTrigger
        value="menu"
        className="gap-1.5 rounded-lg px-4 text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
      >
        <UtensilsCrossed className="size-4" />
        Menu
      </TabsTrigger>
      <TabsTrigger
        value="tag"
        className="gap-1.5 rounded-lg px-4 text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
      >
        <Tags className="size-4" />
        Tag Menu
      </TabsTrigger>
      <TabsTrigger
        value="voucher"
        className="gap-1.5 rounded-lg px-4 text-muted-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-sm"
      >
        <Ticket className="size-4" />
        Voucher
      </TabsTrigger>
    </TabsList>
  );

  return (
    <DashboardPage>
      <Tabs value={tab} onValueChange={setTab} className="w-full gap-0">
        {tab === 'menu' ? (
          <MenuManagement tabs={tabs} />
        ) : tab === 'tag' ? (
          <TagMenuManagement tabs={tabs} />
        ) : (
          <VoucherManagement tabs={tabs} />
        )}
      </Tabs>
    </DashboardPage>
  );
}
