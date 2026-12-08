import { InvoiceViewer } from "@/components/InvoiceViewer";

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <InvoiceViewer id={id} />;
}
