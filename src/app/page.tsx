'use client';

import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Image from 'next/image';
import LoginButton from '@/components/auth/login-button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Album, Bot, Search } from 'lucide-react';

interface ScryfallCard {
    id: string;
    name: string;
    image_uris?: {
        art_crop: string;
    };
    artist: string;
}

const features = [
    {
      icon: <Search className="h-8 w-8 mb-4" />,
      title: 'Find Any Card',
      description: 'Search the entire Scryfall database to find any Magic: The Gathering card ever printed.',
    },
    {
      icon: <Bot className="h-8 w-8 mb-4" />,
      title: 'Generate with AI',
      description: 'Use generative AI to create unique, witty, and memorable voice lines for your favorite cards.',
    },
    {
      icon: <Album className="h-8 w-8 mb-4" />,
      title: 'Build Your Soundboard',
      description: 'Organize your generated sounds into a personal soundboard, ready for your next game night.',
    },
];

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [randomCards, setRandomCards] = useState<ScryfallCard[]>([]);
  const [loadingArtworks, setLoadingArtworks] = useState(true);

  useEffect(() => {
    if (user) {
      router.push('/dashboard');
    }
  }, [user, router]);
  
  useEffect(() => {
    const fetchRandomCards = async () => {
        setLoadingArtworks(true);
        const promises = Array(features.length).fill(null).map(() => 
            fetch('https://api.scryfall.com/cards/random').then(res => res.json())
        );
        try {
            const results = await Promise.all(promises);
            const validCards = results.filter(card => card.image_uris?.art_crop);
            setRandomCards(validCards);
        } catch (error) {
            console.error("Failed to fetch random cards", error);
        } finally {
            setLoadingArtworks(false);
        }
    };

    fetchRandomCards();
  }, []);

  if (loading || user) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-background">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="w-full bg-background text-foreground">
      <section className="container mx-auto px-4 md:px-6 py-12 md:py-24 lg:py-32">
        <div className="grid md:grid-cols-2 gap-12 items-center">
          <div className="flex flex-col gap-4">
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold font-headline tracking-tighter">
              Never Miss a Trigger Again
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
          <div className="relative h-64 md:h-96 w-full rounded-xl overflow-hidden shadow-2xl group">
             <Image
                src="https://images.unsplash.com/photo-1587876931567-564ce588bfbd?crop=entropy&cs=tinysrgb&fit=max&fm=jpg&ixid=M3w3NDE5ODJ8MHwxfHNlYXJjaHw1fHxmYW50YXN5JTIwbGlicmFyeXxlbnwwfHx8fDE3NjU4OTY4ODV8MA&ixlib=rb-4.1.0&q=80&w=1080"
                alt="A mystical library"
                fill
                className="object-cover transition-transform duration-500 group-hover:scale-105"
                data-ai-hint="fantasy library"
                sizes="(max-width: 768px) 100vw, 50vw"
              />
             <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
              <div className="absolute bottom-6 left-6 text-white">
                <h2 className="text-2xl font-bold">DYPT1</h2>
                <p className="text-sm">Remember your triggers, in style.</p>
              </div>
          </div>
        </div>
      </section>

      <section className="bg-muted/50 py-16 md:py-24">
        <div className="container mx-auto px-4 md:px-6">
          <div className="flex flex-col items-center text-center gap-4 mb-12">
            <h2 className="text-3xl md:text-4xl font-bold font-headline">Infinite Possibilities</h2>
            <p className="text-muted-foreground max-w-2xl">
              Every game is a new performance. See what the AI comes up with for your favorite cards.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {loadingArtworks ? (
                features.map((_, index) => (
                    <Card key={index} className="overflow-hidden">
                        <Skeleton className="aspect-[4/3] w-full" />
                    </Card>
                ))
            ) : (
                features.map((feature, index) => (
                  <Card key={index} className="overflow-hidden group relative text-white flex flex-col justify-end p-6 aspect-[4/3]">
                      {randomCards[index]?.image_uris?.art_crop && (
                          <Image 
                              src={randomCards[index].image_uris.art_crop}
                              alt={`Art for ${randomCards[index].name}`}
                              fill
                              className="object-cover transition-transform duration-500 group-hover:scale-110 -z-10"
                              sizes="(max-width: 768px) 100vw, 33vw"
                          />
                      )}
                       <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/50 to-transparent -z-10"></div>
                       {feature.icon}
                       <h3 className="text-xl font-bold">{feature.title}</h3>
                       <p className="text-sm text-white/80 mt-2">{feature.description}</p>
                  </Card>
                ))
            )}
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
