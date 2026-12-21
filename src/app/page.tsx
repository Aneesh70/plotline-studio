import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 px-6 py-20 text-center">
      <p className="font-mono text-sm tracking-widest text-muted-foreground">
        30x40 &middot; 25x50 &middot; 20x30
      </p>
      <h1 className="text-5xl font-semibold sm:text-6xl">Plotline Studio</h1>
      <p className="max-w-md text-lg text-muted-foreground">
        Designed to fit your plot.
      </p>
      <Button className="bg-cta text-cta-foreground hover:bg-cta/90">
        Find plans for my plot
      </Button>
    </div>
  );
}
