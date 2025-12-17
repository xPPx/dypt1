'use client';

import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { PlusCircle } from 'lucide-react';
import { useSoundboardCards } from '@/lib/firestore';
import Image from 'next/image';
import { Card, CardContent } from '@/components/ui/card';
import { SoundboardCard } from '@/lib/types';

function SoundboardCardDisplay({ card }: { card: SoundboardCard }) {
  return (
    <Link href={`/cards/${card.id}`}>
      <Card className="overflow-hidden group">
        <CardContent className="p-0">
          <div className="relative aspect-[240/335]">
              <Image
                  src={card.imageUrl}
                  alt={card.name}
                  fill
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                  sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, (max-width: 1024px) 25vw, 20vw"
              />
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}

export default function DashboardPage() {
  const { cards, loading } = useSoundboardCards();

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold font-headline">My Soundboard</h1>
        <Button asChild>
          <Link href="/add">
            <PlusCircle className="mr-2 h-4 w-4" />
            Add New Card
          </Link>
        </Button>
      </div>
      
      {loading ? (
         <div className="flex justify-center items-center py-24">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      ) : cards.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/30 py-24 text-center">
          <h2 className="text-2xl font-semibold tracking-tight">
            Your soundboard is empty
          </h2>
          <p className="mt-2 text-muted-foreground">
            Get started by adding your first card.
          </p>
          <Button className="mt-6" asChild>
            <Link href="/add">
              <PlusCircle className="mr-2 h-4 w-4" />
              Add a Card
            </Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {cards.map(card => (
            <SoundboardCardDisplay key={card.id} card={card} />
          ))}
        </div>
      )}
    </div>
  );
}
