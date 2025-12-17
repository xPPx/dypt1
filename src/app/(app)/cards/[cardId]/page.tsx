'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getCard, getSoundsForCard, deleteSound, uploadSound } from '@/lib/firestore';
import { SoundboardCard, Sound } from '@/lib/types';
import { useAuth } from '@/hooks/use-auth';
import { PlusCircle, Music, Trash2, Pause, Play, Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { generateSound } from '@/ai/flows/generate-sound-flow';

function SoundPlayer({ sound }: { sound: Sound }) {
    const [isPlaying, setIsPlaying] = useState(false);
    const audioRef = useRef<HTMLAudioElement>(null);
    const { user } = useAuth();
    const { toast } = useToast();

    const togglePlay = () => {
        if (!audioRef.current) return;
        if (isPlaying) {
            audioRef.current.pause();
        } else {
            audioRef.current.play();
        }
    };

    const handleDelete = async () => {
        if (!user) return;
        const confirmDelete = confirm("Are you sure you want to delete this sound?");
        if (confirmDelete) {
            try {
                await deleteSound(user.uid, sound.cardId, sound.id);
                toast({ title: "Sound deleted successfully" });
            } catch (error) {
                console.error("Error deleting sound:", error);
                toast({ variant: "destructive", title: "Failed to delete sound" });
            }
        }
    };

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;

        const handlePlay = () => setIsPlaying(true);
        const handlePause = () => setIsPlaying(false);
        const handleEnded = () => setIsPlaying(false);

        audio.addEventListener('play', handlePlay);
        audio.addEventListener('pause', handlePause);
        audio.addEventListener('ended', handleEnded);

        return () => {
            audio.removeEventListener('play', handlePlay);
            audio.removeEventListener('pause', handlePause);
            audio.removeEventListener('ended', handleEnded);
        }
    }, []);

    return (
        <div className="flex items-center justify-between p-3 bg-muted rounded-lg">
            <div className="flex items-center gap-4">
                <Button size="icon" variant="ghost" onClick={togglePlay} className="flex-shrink-0">
                    {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                </Button>
                <span className="font-medium">{sound.name}</span>
            </div>
            <Button size="icon" variant="ghost" onClick={handleDelete} className="text-destructive/70 hover:text-destructive">
                <Trash2 className="h-5 w-5" />
            </Button>
            <audio ref={audioRef} src={sound.url} preload="auto" />
        </div>
    );
}

export default function CardDetailPage() {
    const params = useParams();
    const cardId = params.cardId as string;
    const [card, setCard] = useState<SoundboardCard | null>(null);
    const [sounds, setSounds] = useState<Sound[]>([]);
    const [loading, setLoading] = useState(true);
    const [isGenerating, setIsGenerating] = useState(false);
    const { user } = useAuth();
    const { toast } = useToast();

    useEffect(() => {
        if (!user || !cardId) return;

        const fetchCardData = async () => {
            setLoading(true);
            const cardData = await getCard(user.uid, cardId);
            setCard(cardData);
            setLoading(false);
        };

        fetchCardData();

        const unsubscribe = getSoundsForCard(user.uid, cardId, setSounds);

        return () => unsubscribe();
    }, [user, cardId]);

    const handleGenerateSound = async () => {
        if (!card || !user) return;
        setIsGenerating(true);

        try {
            const { phrase, audioDataUri } = await generateSound({
                cardName: card.name,
                cardArtist: card.artist
            });
            
            // Convert data URI to blob
            const response = await fetch(audioDataUri);
            const blob = await response.blob();

            // Upload to storage and save metadata to firestore
            await uploadSound(user.uid, card.id, phrase, blob);

            toast({
                title: "Sound Generated!",
                description: `Phrase: "${phrase}"`,
            });
        } catch (error) {
            console.error("Error generating sound:", error);
            toast({
                variant: "destructive",
                title: "Oh no! Something went wrong.",
                description: "Could not generate sound. Please try again later.",
            });
        } finally {
            setIsGenerating(false);
        }
    };
    
    if (loading) {
        return <div className="flex justify-center items-center py-24">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>;
    }

    if (!card) {
        return <div className="text-center py-24">Card not found.</div>;
    }

    return (
        <div className="grid md:grid-cols-3 gap-8">
            <div className="md:col-span-1">
                <Card className="sticky top-24">
                    <CardContent className="p-0">
                        <Image
                            src={card.imageUrl}
                            alt={card.name}
                            width={500}
                            height={700}
                            className="rounded-t-lg"
                        />
                    </CardContent>
                </Card>
            </div>
            <div className="md:col-span-2 space-y-8">
                <Card>
                    <CardHeader>
                        <CardTitle className="flex justify-between items-center">
                            <span>{card.name}</span>
                            <Button size="sm" onClick={handleGenerateSound} disabled={isGenerating}>
                                {isGenerating ? (
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : (
                                    <PlusCircle className="mr-2 h-4 w-4" />
                                )}
                                Generate Sound
                            </Button>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {sounds.length > 0 ? (
                            <div className="space-y-2">
                                {sounds.map(sound => (
                                    <SoundPlayer key={sound.id} sound={sound} />
                                ))}
                            </div>
                        ) : (
                             isGenerating ? (
                                <div className="text-center text-muted-foreground">
                                    <p>Generating a new sound for you...</p>
                                    <p className="text-xs mt-2">This may take a moment.</p>
                                </div>
                            ) : (
                                <p className="text-muted-foreground">No sounds have been generated for this card yet.</p>
                            )
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}

    