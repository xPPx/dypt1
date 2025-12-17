
'use client';

import { useMemo } from 'react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { PlusCircle, Heart, Star } from 'lucide-react';
import { useSoundboardCards, toggleFavorite } from '@/lib/firestore';
import Image from 'next/image';
import { Card, CardContent } from '@/components/ui/card';
import { SoundboardCard } from '@/lib/types';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';


function SoundboardCardDisplay({ card }: { card: SoundboardCard }) {
  const { user } = useAuth();
  const { toast } = useToast();

  const handleToggleFavorite = async (e: React.MouseEvent) => {
    e.preventDefault(); // Prevent navigation
    e.stopPropagation();
    if (!user) return;
    try {
        await toggleFavorite(user.uid, card.id, card.isFavorite || false);
        toast({
          title: card.isFavorite ? "Removed from favorites" : "Added to favorites",
        })
    } catch (error) {
        console.error("Error toggling favorite:", error);
        toast({ variant: "destructive", title: "Failed to update favorite status" });
    }
  };


  return (
    <Card className="overflow-hidden group relative">
      <Link href={`/cards/${card.id}`}>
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
      </Link>
      <TooltipProvider>
        <Tooltip>
            <TooltipTrigger asChild>
                <Button 
                    variant="ghost" 
                    size="icon" 
                    className="absolute top-2 right-2 h-8 w-8 bg-black/50 hover:bg-black/70 text-white hover:text-white rounded-full"
                    onClick={handleToggleFavorite}
                >
                    <Heart className={cn("h-4 w-4", card.isFavorite ? "text-red-500 fill-current" : "text-white")} />
                </Button>
            </TooltipTrigger>
            <TooltipContent>
                <p>{card.isFavorite ? "Remove from Favorites" : "Add to Favorites"}</p>
            </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </Card>
  )
}

function CardGrid({ cards }: { cards: SoundboardCard[] }) {
    if (cards.length === 0) return null;
    return (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {cards.map(card => (
            <SoundboardCardDisplay key={card.id} card={card} />
          ))}
        </div>
    )
}

function EmptyState({ isFavoritesTab }: { isFavoritesTab: boolean }) {
    return (
        <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-muted-foreground/30 py-24 text-center">
            <h2 className="text-2xl font-semibold tracking-tight">
                {isFavoritesTab ? "No favorites yet" : "Your soundboard is empty"}
            </h2>
            <p className="mt-2 text-muted-foreground">
                {isFavoritesTab ? "Click the heart on a card to add it here." : "Get started by adding your first card."}
            </p>
            {!isFavoritesTab && (
                <Button className="mt-6" asChild>
                    <Link href="/add">
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Add a Card
                    </Link>
                </Button>
            )}
        </div>
    )
}


export default function DashboardPage() {
  const { cards, loading } = useSoundboardCards();
  
  const favoriteCards = useMemo(() => cards.filter(card => card.isFavorite), [cards]);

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
      ) : (
        <Tabs defaultValue="home">
            <TabsList className="grid w-full grid-cols-2 max-w-sm">
                <TabsTrigger value="home">Home</TabsTrigger>
                <TabsTrigger value="favorites">
                    <Heart className="mr-2 h-4 w-4" /> Favorites
                </TabsTrigger>
            </TabsList>
            <TabsContent value="home" className="mt-6">
                {cards.length > 0 ? <CardGrid cards={cards} /> : <EmptyState isFavoritesTab={false} />}
            </TabsContent>
            <TabsContent value="favorites" className="mt-6">
                {favoriteCards.length > 0 ? <CardGrid cards={favoriteCards} /> : <EmptyState isFavoritesTab={true} />}
            </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

