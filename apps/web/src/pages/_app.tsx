import '../styles/globals.css';
import type { AppProps } from 'next/app';
import type { NextPage } from 'next';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { AuthProvider } from '../lib/auth-context';
import { PermissionsProvider } from '../lib/permissions-context';
import { Navbar } from '../components/common/Navbar';
import { Footer } from '../components/common/Footer';
import { AdminLayout } from '../components/admin/AdminLayout';

export type NextPageWithLayout<P = {}, IP = P> = NextPage<P, IP> & {
  getLayout?: (page: React.ReactElement) => React.ReactNode;
};

type AppPropsWithLayout = AppProps & {
  Component: NextPageWithLayout;
};

export default function App({ Component, pageProps }: AppPropsWithLayout) {
  const router = useRouter();

  // Determine layout strategy:
  // 1. Explicit per-page getLayout defined on page component
  // 2. Admin routes fallback to dedicated AdminLayout shell
  // 3. Login and Auth invitation pages render without consumer Navbar/Footer
  // 4. Consumer-facing pages retain standard Navbar and Footer
  const getLayout =
    Component.getLayout ??
    ((page: React.ReactElement) => {
      if (router.pathname.startsWith('/admin')) {
        return <AdminLayout>{page}</AdminLayout>;
      }
      if (router.pathname === '/login' || router.pathname.startsWith('/auth/')) {
        return (
          <div className="min-h-screen bg-slate-50 text-slate-900 font-sans antialiased">
            {page}
          </div>
        );
      }
      return (
        <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 font-sans antialiased">
          <Navbar />
          <main className="flex-1">{page}</main>
          <Footer />
        </div>
      );
    });

  return (
    <AuthProvider>
      <Head>
        <title>NxtOpp — Community-Powered Academic & Career Discovery</title>
        <meta
          name="description"
          content="Discover verified hackathons, fellowships, research grants, scholarships, and internships curated by campus ambassadors."
        />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" href="/favicon.ico" />
      </Head>

      <PermissionsProvider>
        {getLayout(<Component {...pageProps} />)}
      </PermissionsProvider>
    </AuthProvider>
  );
}
