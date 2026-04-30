export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-gray-50">
      {/* TODO: Sidebar + Header do painel do tenant */}
      <main className="flex-1">{children}</main>
    </div>
  );
}
