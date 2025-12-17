import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";

export default function AddCardPage() {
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
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
                <Input placeholder="Search for a Magic: The Gathering card..." className="pl-10" />
            </div>
             {/* Search results will be displayed here */}
             <div className="mt-8 text-center text-muted-foreground">
                <p>Search results will appear here.</p>
             </div>
        </CardContent>
      </Card>
    </div>
  );
}
