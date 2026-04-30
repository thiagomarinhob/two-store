export default function CatalogLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-white">
      {/* TODO: Header público do catálogo do tenant */}
      <main>{children}</main>
      {/* TODO: Footer */}
    </div>
  );
}
