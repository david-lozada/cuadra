export function MarketingShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="landing min-h-screen bg-background font-sans text-foreground antialiased">
      {children}
    </div>
  );
}
