export function MarketingShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="marketing min-h-screen bg-background font-heading text-foreground antialiased">
      {children}
    </div>
  );
}
