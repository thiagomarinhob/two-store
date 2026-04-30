export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-gray-900">
      {/* TODO: Sidebar do superadmin */}
      <main className="flex-1 text-white">{children}</main>
    </div>
  );
}
