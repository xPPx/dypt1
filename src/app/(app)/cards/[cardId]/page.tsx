'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { getCard, getSoundsForCard, deleteSound, uploadSound, getUserProfile, updateUserProfile, toggleFavorite } from '@/lib/firestore';
import { SoundboardCard, Sound } from '@/lib/types';
import { useAuth } from '@/hooks/use-auth';
import { PlusCircle, Music, Trash2, Pause, Play, Loader2, Heart } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { generateSound } from '@/ai/flows/generate-sound-flow';
import { TooltipProvider, Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';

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

const MAX_SOUNDS_PER_CARD = 3;
const MAX_SOUNDS_PER_USER = 5;
const GENERATION_COOLDOWN_MS = 60000; // 60 seconds

export default function CardDetailPage() {
    const params = useParams();
    const cardId = params.cardId as string;
    const [card, setCard] = useState<SoundboardCard | null>(null);
    const [sounds, setSounds] = useState<Sound[]>([]);
    const [userSoundCount, setUserSoundCount] = useState(0);
    const [lastGenerationTime, setLastGenerationTime] = useState(0);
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
            
            const userProfile = await getUserProfile(user.uid);
            setUserSoundCount(userProfile?.generatedSoundCount || 0);
            
            setLoading(false);
        };
        
        fetchCardData();

        const storedTime = localStorage.getItem('lastSoundGenerationTime');
        if (storedTime) {
            setLastGenerationTime(parseInt(storedTime, 10));
        }

        const unsubscribe = getSoundsForCard(user.uid, cardId, setSounds);

        return () => unsubscribe();
    }, [user, cardId]);
    
    const { canGenerate, disabledReason } = useMemo(() => {
        if (sounds.length >= MAX_SOUNDS_PER_CARD) {
            return { canGenerate: false, disabledReason: `Maximum ${MAX_SOUNDS_PER_CARD} sounds per card reached.` };
        }
        if (userSoundCount >= MAX_SOUNDS_PER_USER) {
            return { canGenerate: false, disabledReason: `You have reached your limit of ${MAX_SOUNDS_PER_USER} generated sounds.` };
        }
        const timeSinceLast = Date.now() - lastGenerationTime;
        if (timeSinceLast < GENERATION_COOLDOWN_MS) {
            const timeLeft = Math.ceil((GENERATION_COOLDOWN_MS - timeSinceLast) / 1000);
            return { canGenerate: false, disabledReason: `Please wait ${timeLeft} seconds before generating another sound.` };
        }

        return { canGenerate: true, disabledReason: null };

    }, [sounds.length, userSoundCount, lastGenerationTime]);


    const handleGenerateSound = async () => {
        if (!card || !user || !canGenerate) return;
        setIsGenerating(true);

        try {
            const { phrase, audioDataUri } = await generateSound({
                cardName: card.name,
                cardArtist: card.artist,
                oracleText: card.oracleText || '',
            });
            
            const response = await fetch(audioDataUri);
            const blob = await response.blob();

            await uploadSound(user.uid, card.id, phrase, blob);

            const newSoundCount = (userSoundCount || 0) + 1;
            await updateUserProfile(user.uid, { generatedSoundCount: newSoundCount });
            setUserSoundCount(newSoundCount);
            
            const now = Date.now();
            setLastGenerationTime(now);
            localStorage.setItem('lastSoundGenerationTime', now.toString());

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

    const handleToggleFavorite = async () => {
        if (!user || !card) return;
        try {
            await toggleFavorite(user.uid, card.id, card.isFavorite || false);
            setCard(prev => prev ? { ...prev, isFavorite: !prev.isFavorite } : null);
        } catch (error) {
            console.error("Error toggling favorite:", error);
            toast({ variant: "destructive", title: "Failed to update favorite status" });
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

    const generateButton = (
        <Button size="sm" onClick={handleGenerateSound} disabled={isGenerating || !canGenerate}>
            {isGenerating ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
                <PlusCircle className="mr-2 h-4 w-4" />
            )}
            Generate Sound
        </Button>
    );

    return (
        <TooltipProvider>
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
                            <CardTitle className="flex justify-between items-start">
                                <div className="flex-grow">
                                    <h2 className="text-2xl font-semibold leading-none tracking-tight">{card.name}</h2>
                                    <p className="text-sm text-muted-foreground mt-1">by {card.artist}</p>
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0 ml-4">
                                     <Tooltip>
                                        <TooltipTrigger asChild>
                                            <Button variant="ghost" size="icon" onClick={handleToggleFavorite}>
                                                <Heart className={cn("h-6 w-6", card.isFavorite ? "text-red-500 fill-current" : "text-muted-foreground")} />
                                            </Button>
                                        </TooltipTrigger>
                                        <TooltipContent>
                                            <p>{card.isFavorite ? "Remove from Favorites" : "Add to Favorites"}</p>
                                        </TooltipContent>
                                    </Tooltip>

                                    {disabledReason ? (
                                        <Tooltip>
                                            <TooltipTrigger asChild>
                                                <div className="inline-block">{generateButton}</div>
                                            </TooltipTrigger>
                                            <TooltipContent>
                                                <p>{disabledReason}</p>
                                            </TooltipContent>
                                        </Tooltip>
                                    ) : (
                                        generateButton
                                    )}
                                </div>
                            </CardTitle>
                             {card.oracleText && (
                                <CardDescription>
                                    <ScrollArea className="h-24 w-full rounded-md border p-4 text-xs">
                                        {card.oracleText}
                                    </ScrollArea>
                                </CardDescription>
                            )}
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
        </TooltipProvider>
    );
}
