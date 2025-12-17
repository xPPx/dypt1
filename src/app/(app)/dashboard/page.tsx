import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { PlusCircle } from 'lucide-react';

export default function DashboardPage() {
  // In a real application, you would fetch user's cards from Firestore here.
  const cards: any[] = [];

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

      {cards.length === 0 ? (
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
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
          {/*
            When cards are fetched, they will be mapped here.
            Example:
            {cards.map(card => (
              <SoundboardCard key={card.id} card={card} />
            ))}
          */}
        </div>
      )}
    </div>
  );
}
