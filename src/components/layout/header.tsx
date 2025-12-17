'use client';

import Link from 'next/link';
import { useAuth } from '@/hooks/use-auth';
import { UserNav } from './user-nav';
import LoginButton from '../auth/login-button';
import { Button } from '../ui/button';

export default function Header() {
  const { user, loading } = useAuth();

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center">
        <div className="mr-4 flex">
          <Link href="/" className="mr-6 flex items-center space-x-2">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 256 256"
              className="h-6 w-6 fill-primary"
            >
              <path d="M213.39,153.86,142.6,224.65a13.9,13.9,0,0,1-19.8,0L52,153.86a14,14,0,0,1,0-19.8L122.8,63.27a14,14,0,0,1,19.8,0L213.39,134.06a14,14,0,0,1,0,19.8Z" opacity="0.2"></path>
              <path d="M226.78,137.94,156,208.72a22,22,0,0,1-31.22,0L54,137.94a22,22,0,0,1,0-31.22L124.78,36a22,22,0,0,1,31.22,0L226.78,106.72a22,22,0,0,1,0,31.22ZM149.23,53.49,78.44,124.27,132,177.83l70.79-70.78Z"></path>
            </svg>
            <span className="font-bold font-headline">DYPT1</span>
          </Link>
          <nav className="flex items-center space-x-6 text-sm font-medium">
            {user && (
              <>
                <Link
                  href="/dashboard"
                  className="transition-colors hover:text-foreground/80 text-foreground/60"
                >
                  Dashboard
                </Link>
                <Link
                  href="/add"
                  className="transition-colors hover:text-foreground/80 text-foreground/60"
                >
                  Add Card
                </Link>
              </>
            )}
          </nav>
        </div>
        <div className="flex flex-1 items-center justify-end space-x-4">
          {loading ? (
             <div className="h-8 w-8 animate-pulse rounded-full bg-muted" />
          ) : user ? (
            <UserNav />
          ) : (
            <Button asChild variant="ghost" size="sm">
               <Link href="/">Sign In</Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
