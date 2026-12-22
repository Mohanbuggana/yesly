export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-background p-6 text-center">
      <div>
        <h1 className="text-2xl font-bold">This link isn&apos;t working</h1>
        <p className="mt-2 text-muted-foreground">
          The invitation may have been removed, or the link was copied incompletely.
        </p>
      </div>
    </main>
  );
}
