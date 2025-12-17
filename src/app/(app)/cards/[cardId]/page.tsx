'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getCard, getSoundsForCard, uploadSound, deleteSound } from '@/lib/firestore';
import { SoundboardCard, Sound } from '@/lib/types';
import { useAuth } from '@/hooks/use-auth';
import { PlusCircle, Music, Trash2, Mic, Upload, X, Pause, Play, Waveform } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from '@/hooks/use-toast';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';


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

function RecordAudio({ cardId, onUploadComplete }: { cardId: string, onUploadComplete: () => void }) {
    const [isRecording, setIsRecording] = useState(false);
    const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
    const [soundName, setSoundName] = useState('');
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const audioChunksRef = useRef<Blob[]>([]);
    const { user } = useAuth();
    const { toast } = useToast();
    const [isUploading, setIsUploading] = useState(false);

    const startRecording = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaRecorderRef.current = new MediaRecorder(stream);
            mediaRecorderRef.current.ondataavailable = (event) => {
                audioChunksRef.current.push(event.data);
            };
            mediaRecorderRef.current.onstop = () => {
                const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
                setAudioBlob(blob);
                audioChunksRef.current = [];
            };
            mediaRecorderRef.current.start();
            setIsRecording(true);
        } catch (error) {
            console.error("Error accessing microphone:", error);
            toast({ variant: "destructive", title: "Microphone not available", description: "Please check your microphone permissions."});
        }
    };

    const stopRecording = () => {
        if (mediaRecorderRef.current && isRecording) {
            mediaRecorderRef.current.stop();
            setIsRecording(false);
        }
    };

    const handleUpload = async () => {
        if (!audioBlob || !soundName.trim() || !user) return;
        setIsUploading(true);
        try {
            await uploadSound(user.uid, cardId, soundName, audioBlob);
            toast({ title: 'Sound uploaded!', description: 'Your recording has been added to the card.' });
            reset();
            onUploadComplete();
        } catch (error) {
            console.error("Error uploading recording:", error);
            toast({ variant: "destructive", title: "Upload failed", description: "Could not upload the recorded sound."});
        } finally {
            setIsUploading(false);
        }
    };

    const reset = () => {
        setIsRecording(false);
        setAudioBlob(null);
        setSoundName('');
    }

    return (
        <div className="space-y-4">
            {!audioBlob ? (
                <div className="flex flex-col items-center justify-center space-y-4">
                    <Button onClick={isRecording ? stopRecording : startRecording} size="lg" className="w-24 h-24 rounded-full">
                        {isRecording ? <Pause className="h-8 w-8" /> : <Mic className="h-8 w-8" />}
                    </Button>
                    <p className="text-muted-foreground">{isRecording ? "Recording..." : "Click to record"}</p>
                </div>
            ) : (
                <div className="space-y-4">
                    <h3 className="font-medium">Recording Complete</h3>
                     <audio src={URL.createObjectURL(audioBlob)} controls className="w-full" />
                    <Input 
                        placeholder="Enter sound name" 
                        value={soundName} 
                        onChange={e => setSoundName(e.target.value)}
                    />
                    <div className="flex gap-2">
                        <Button onClick={handleUpload} disabled={isUploading || !soundName.trim()}>
                            {isUploading ? "Uploading..." : "Upload"}
                        </Button>
                        <Button variant="outline" onClick={reset}>Record Again</Button>
                    </div>
                </div>
            )}
        </div>
    );
}

function UploadAudio({ cardId, onUploadComplete }: { cardId: string, onUploadComplete: () => void }) {
    const [file, setFile] = useState<File | null>(null);
    const [soundName, setSoundName] = useState('');
    const { user } = useAuth();
    const { toast } = useToast();
    const [isUploading, setIsUploading] = useState(false);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setFile(e.target.files[0]);
        }
    };

    const handleUpload = async () => {
        if (!file || !soundName.trim() || !user) return;
        setIsUploading(true);
        try {
            await uploadSound(user.uid, cardId, soundName, file);
            toast({ title: 'Sound uploaded!', description: `${soundName} has been added to the card.` });
            reset();
            onUploadComplete();
        } catch (error) {
            console.error("Error uploading file:", error);
            toast({ variant: "destructive", title: "Upload failed", description: "Could not upload the sound file."});
        } finally {
            setIsUploading(false);
        }
    };
    
    const reset = () => {
        setFile(null);
        setSoundName('');
    }

    return (
        <div className="space-y-4">
            <div className="grid w-full max-w-sm items-center gap-1.5">
                <Label htmlFor="sound-name">Sound Name</Label>
                <Input 
                    id="sound-name" 
                    placeholder="E.g., 'Entry Quote'"
                    value={soundName}
                    onChange={e => setSoundName(e.target.value)}
                />
            </div>
             <div className="grid w-full max-w-sm items-center gap-1.5">
                <Label htmlFor="audio-file">Audio File</Label>
                <Input id="audio-file" type="file" accept="audio/*" onChange={handleFileChange} />
            </div>
            {file && <p className="text-sm text-muted-foreground">Selected: {file.name}</p>}
            <Button onClick={handleUpload} disabled={isUploading || !file || !soundName.trim()}>
                {isUploading ? "Uploading..." : "Upload Sound"}
            </Button>
        </div>
    );
}


export default function CardDetailPage() {
    const params = useParams();
    const cardId = params.cardId as string;
    const [card, setCard] = useState<SoundboardCard | null>(null);
    const [sounds, setSounds] = useState<Sound[]>([]);
    const [loading, setLoading] = useState(true);
    const [isAddSoundOpen, setIsAddSoundOpen] = useState(false);
    const { user } = useAuth();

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

    const onUploadComplete = () => {
        setIsAddSoundOpen(false);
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
                            <Dialog open={isAddSoundOpen} onOpenChange={setIsAddSoundOpen}>
                                <DialogTrigger asChild>
                                    <Button size="sm">
                                        <PlusCircle className="mr-2 h-4 w-4" />
                                        Add Sound
                                    </Button>
                                </DialogTrigger>
                                <DialogContent>
                                    <DialogHeader>
                                        <DialogTitle>Add a New Sound</DialogTitle>
                                    </DialogHeader>
                                    <Tabs defaultValue="upload">
                                        <TabsList className="grid w-full grid-cols-2">
                                            <TabsTrigger value="upload"><Upload className="mr-2 h-4 w-4"/>Upload File</TabsTrigger>
                                            <TabsTrigger value="record"><Mic className="mr-2 h-4 w-4"/>Record Audio</TabsTrigger>
                                        </TabsList>
                                        <TabsContent value="upload" className="pt-4">
                                            <UploadAudio cardId={card.id} onUploadComplete={onUploadComplete} />
                                        </TabsContent>
                                        <TabsContent value="record" className="pt-4">
                                            <RecordAudio cardId={card.id} onUploadComplete={onUploadComplete} />
                                        </TabsContent>
                                    </Tabs>
                                </DialogContent>
                            </Dialog>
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
                            <p className="text-muted-foreground">No sounds have been added for this card yet.</p>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
