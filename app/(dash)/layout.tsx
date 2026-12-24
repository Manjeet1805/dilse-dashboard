import Link from 'next/link';
import { Suspense } from 'react';
import Nav from '@/components/Nav';
import ThemeToggle from '@/components/ThemeToggle';
import MobileMenu from '@/components/MobileMenu';
import { supabaseServer } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const { data } = await (await supabaseServer()).auth.getUser();
  return (
    <>
      <header className="top">
        <div className="top-in">
          <Link href="/" className="brand"><img src="/icon.svg" alt="" />Dil Se</Link>
          <Suspense><Nav /></Suspense>
          <div className="who">
            <ThemeToggle />
            <span>{data.user?.email}</span>
            <form action="/auth/signout" method="post"><button className="linkbtn">Sign out</button></form>
          </div>
          <Suspense><MobileMenu email={data.user?.email} /></Suspense>
        </div>
      </header>
      <main className="wrap">{children}</main>
    </>
  );
}
