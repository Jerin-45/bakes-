import { Mail } from 'lucide-react';
import { Badge, Card } from '@/components/ui';
import { MOCK_INQUIRIES } from '@/data/mockOrders';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

export function AdminCustomersPage() {
  useDocumentTitle('Admin · Customers & Inquiries');

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold tracking-[0.2em] text-caramel uppercase">
          Client Relationships
        </p>
        <h2 className="mt-1 font-serif text-3xl font-semibold text-espresso">
          Customers &amp; Gifting Inquiries
        </h2>
      </div>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {MOCK_INQUIRIES.map((inquiry) => (
          <Card key={inquiry.id} surface="ivory" className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-serif text-xl font-semibold text-espresso">{inquiry.name}</h3>
                <p className="mt-0.5 flex items-center gap-1.5 text-xs text-espresso/70">
                  <Mail className="h-3.5 w-3.5 text-caramel" />
                  {inquiry.email}
                </p>
              </div>
              <Badge tone={inquiry.status === 'new' ? 'caramel' : 'linen'}>{inquiry.status}</Badge>
            </div>
            <div className="rounded-xl bg-linen/70 p-3.5 text-xs text-espresso/85">
              <p className="font-medium text-espresso">{inquiry.occasion}</p>
              <p className="mt-1">Requested quantity: {inquiry.boxQuantity} assorted boxes</p>
            </div>
            <p className="text-[11px] text-espresso/55">Received {inquiry.receivedAt}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
