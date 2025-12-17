'use client';

import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import Image from 'next/image';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import LoginButton from '@/components/auth/login-button';
import { Card, CardContent } from '@/components/ui/card';
import { Check } from 'lucide-react';

const features = [
  "Search for any Magic: The Gathering card",
  "Generate witty voice lines with AI for card triggers",
  "Build a personalized soundboard of your favorite cards",
  "Favorite your most-used cards for quick access",
  "Listen to unique, AI-generated audio for each line",
];

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (user) {
      router.push('/dashboard');
    }
  }, [user, router]);

  if (loading || user) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  const heroImage = PlaceHolderImages.find(p => p.id === "hero-image");

  return (
    <div className="w-full bg-background text-foreground">
      <section className="container mx-auto px-4 md:px-6 py-12 md:py-24 lg:py-32">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div className="flex flex-col gap-4">
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold font-headline tracking-tighter">
              DYPT1
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground">
              Your Personal Magic: The Gathering Soundboard.
            </p>
            <p className="max-w-xl">
             Bring your favorite Magic cards to life. Use AI to generate unique, funny voice lines for card triggers and build the ultimate soundboard.
            </p>
            <div className="mt-4">
              <LoginButton />
            </div>
          </div>
          <div className="relative h-64 md:h-96 w-full rounded-xl overflow-hidden shadow-2xl">
            {heroImage && (
              <Image
                src={heroImage.imageUrl}
                alt={heroImage.description}
                fill
                className="object-cover"
                data-ai-hint={heroImage.imageHint}
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            )}
             <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent"></div>
          </div>
        </div>
      </section>

      <section className="bg-muted/50 py-16 md:py-24">
        <div className="container mx-auto px-4 md:px-6">
          <div className="flex flex-col items-center text-center gap-4 mb-12">
            <h2 className="text-3xl md:text-4xl font-bold font-headline">Features</h2>
            <p className="text-muted-foreground max-w-2xl">
              Everything you need to create and share iconic card moments.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, index) => (
              <Card key={index} className="bg-card">
                <CardContent className="p-6 flex items-start gap-4">
                  <div className="bg-primary text-primary-foreground rounded-full h-8 w-8 flex-shrink-0 flex items-center justify-center">
                    <Check className="h-5 w-5" />
                  </div>
                  <p className="font-medium">{feature}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <footer className="container mx-auto px-4 md:px-6 py-8">
        <div className="text-center text-sm text-muted-foreground">
          © {new Date().getFullYear()} DYPT1. All rights reserved.
        </div>
      </footer>
    </div>
  );
}
