import '../styles/globals.css';
import type { AppProps } from 'next/app';
import Head from 'next/head';
import { AuthProvider } from '../lib/auth-context';
import { Navbar } from '../components/common/Navbar';
import { Footer } from '../components/common/Footer';

export default function App({ Component, pageProps }: AppProps) {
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

      <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 font-sans antialiased">
        <Navbar />
        <main className="flex-1">
          <Component {...pageProps} />
        </main>
        <Footer />
      </div>
    </AuthProvider>
  );
}

