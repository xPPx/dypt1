'use client';

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Search, CheckCircle } from "lucide-react";
import { useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { addCardToSoundboard } from "@/lib/firestore";
import { useToast } from "@/hooks/use-toast";
import { useSoundboardCards } from "@/lib/firestore";

interface ScryfallCard {
    id: string;
    name: string;
    image_uris?: {
        normal: string;
    };
    artist: string;
    oracle_text?: string;
}

export default function AddCardPage() {
    const [searchTerm, setSearchTerm] = useState('');
    const [results, setResults] = useState<ScryfallCard[]>([]);
    const [loading, setLoading] = useState(false);
    const [searched, setSearched] = useState(false);
    
    const { user } = useAuth();
    const { toast } = useToast();
    const { cards: soundboardCards } = useSoundboardCards();
    const soundboardCardIds = new Set(soundboardCards.map(c => c.id));

    const handleSearch = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!searchTerm.trim()) return;

        setLoading(true);
        setSearched(true);
        setResults([]);

        try {
            const response = await fetch(`https://api.scryfall.com/cards/search?q=${encodeURIComponent(searchTerm)}`);
            if (response.ok) {
                const data = await response.json();
                setResults(data.data);
            } else {
                setResults([]);
            }
        } catch (error) {
            console.error("Error searching Scryfall:", error);
            setResults([]);
        } finally {
            setLoading(false);
        }
    };

    const handleAddCard = async (card: ScryfallCard) => {
        if (!user) {
            toast({
                variant: "destructive",
                title: "Not logged in",
                description: "You must be logged in to add a card.",
            });
            return;
        }

        try {
            await addCardToSoundboard(user.uid, card);
            toast({
                title: "Card Added!",
                description: `${card.name} has been added to your soundboard.`,
            });
        } catch (error) {
            console.error(error);
            toast({
                variant: "destructive",
                title: "Uh oh! Something went wrong.",
                description: "Could not add card to soundboard.",
            });
        }
    }

  return (
    <div className="space-y-8">
       <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold font-headline">Find a Card</h1>
      </div>
      <Card>
        <CardHeader>
            <CardTitle>Search Scryfall</CardTitle>
        </CardHeader>
        <CardContent>
            <form onSubmit={handleSearch}>
                <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                    <Input 
                        placeholder="Search for a Magic: The Gathering card..." 
                        className="pl-10"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </form>

            <div className="mt-8">
                {loading ? (
                    <div className="flex justify-center items-center">
                        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
                    </div>
                ) : searched && results.length === 0 ? (
                    <div className="text-center text-muted-foreground">
                        <p>No cards found for &quot;{searchTerm}&quot;.</p>
                    </div>
                ) : results.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
                        {results.map((card) => {
                            const isAdded = soundboardCardIds.has(card.id);
                            return card.image_uris?.normal && (
                            <div key={card.id} className="group relative">
                                <Image
                                    src={card.image_uris.normal}
                                    alt={card.name}
                                    width={240}
                                    height={335}
                                    className="rounded-lg shadow-md transition-transform duration-300 group-hover:scale-105"
                                />
                                <div className="absolute inset-0 bg-black/70 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 rounded-lg">
                                    {isAdded ? (
                                        <Button variant="secondary" disabled className="cursor-not-allowed">
                                            <CheckCircle className="mr-2 h-4 w-4" />
                                            Added
                                        </Button>
                                    ) : (
                                        <Button variant="secondary" onClick={() => handleAddCard(card)}>Add to Board</Button>
                                    )}
                                </div>
                            </div>
                        )})}
                    </div>
                ) : (
                    <div className="text-center text-muted-foreground">
                        <p>Search results will appear here.</p>
                    </div>
                )}
            </div>
        </CardContent>
      </Card>
    </div>
  );
}
