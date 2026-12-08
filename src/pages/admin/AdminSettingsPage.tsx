import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  MapPin,
  Plus,
  Save,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card, Input, Skeleton, Textarea } from '@/components/ui';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { formatCurrency } from '@/lib/formatters';
import { isFirebaseConfigured } from '@/lib/firebase';
import {
  createAdminDeliveryZone,
  deleteAdminDeliveryZone,
  fetchAdminDeliveryZones,
  fetchStoreSettings,
  toggleAdminDeliveryZone,
  updateStoreSettings,
  type AdminDeliveryZoneRecord,
  type StoreSettingsRecord,
} from '@/services/adminService';

export function AdminSettingsPage() {
  useDocumentTitle('Admin · Settings & Capacity');
  const [settings, setSettings] = useState<StoreSettingsRecord | null>(null);
  const [timeSlotsText, setTimeSlotsText] = useState('');
  const [zones, setZones] = useState<AdminDeliveryZoneRecord[]>([]);

  // New Delivery Zone form
  const [zoneName, setZoneName] = useState('');
  const [zonePins, setZonePins] = useState('');
  const [zoneFee, setZoneFee] = useState('50');
  const [zoneMinOrder, setZoneMinOrder] = useState('250');
  const [zoneEta, setZoneEta] = useState('Same-day scheduled slot');

  const [isLoading, setIsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [zoneSaving, setZoneSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const loadAll = useCallback(async () => {
    if (!isFirebaseConfigured) {
      setIsLoading(false);
      return;
    }

    try {
      const [s, z] = await Promise.all([fetchStoreSettings(), fetchAdminDeliveryZones()]);
      setSettings(s);
      setTimeSlotsText(s.availableTimeSlots.join('\n'));
      setZones(z);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load store settings.',
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!settings) return;

    const slots = timeSlotsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    if (slots.length === 0) {
      setFeedback({ type: 'error', text: 'Enter at least one delivery/pickup time slot.' });
      return;
    }

    if (!settings.deliveryEnabled && !settings.pickupEnabled) {
      setFeedback({
        type: 'error',
        text: 'Enable at least one fulfillment option (Delivery or Self-Pickup).',
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      await updateStoreSettings({
        ...settings,
        availableTimeSlots: slots,
      });
      setFeedback({
        type: 'success',
        text: 'Bakery settings, capacity limits, and fulfillment options saved to Cloud Firestore.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not save store settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCreateZone = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!zoneName.trim()) return;

    setZoneSaving(true);
    setFeedback(null);
    try {
      const postalCodes = zonePins
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);

      await createAdminDeliveryZone({
        name: zoneName,
        postalCodes,
        deliveryFee: Math.max(0, Number(zoneFee) || 0),
        minOrderAmount: Math.max(0, Number(zoneMinOrder) || 0),
        estimatedEta: zoneEta,
      });
      setZoneName('');
      setZonePins('');
      const refreshedZones = await fetchAdminDeliveryZones();
      setZones(refreshedZones);
      setFeedback({ type: 'success', text: `Added delivery zone "${zoneName.trim()}".` });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not create delivery zone.',
      });
    } finally {
      setZoneSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-caramel uppercase">
            Studio Configuration
          </p>
          <h2 className="mt-1 font-serif text-3xl font-semibold text-espresso">
            Store Settings, Baking Capacity &amp; Delivery Zones
          </h2>
        </div>

        <Badge tone={isFirebaseConfigured ? 'caramel' : 'linen'}>
          <Database className="h-3.5 w-3.5" />
          {isFirebaseConfigured ? 'Firebase Connected' : 'Not Configured'}
        </Badge>
      </div>

      {feedback && (
        <Card surface="linen" className="flex items-start gap-2.5 p-4 text-xs text-espresso">
          {feedback.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-caramel" />
          )}
          <span>{feedback.text}</span>
        </Card>
      )}

      {isLoading ? (
        <Skeleton className="h-96 w-full rounded-2xl" />
      ) : settings ? (
        <div className="space-y-8">
          {/* Store Settings, Capacity & Payment Mode */}
          <Card surface="linen" className="p-6 sm:p-8">
            <form onSubmit={(e) => void handleSaveSettings(e)} className="space-y-6">
              <h3 className="font-serif text-2xl font-semibold text-espresso">
                Identity, Fulfillment &amp; Daily Baking Capacity
              </h3>

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Store Name"
                  value={settings.storeName}
                  onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
                  required
                />
                <Input
                  label="Tagline"
                  value={settings.tagline}
                  onChange={(e) => setSettings({ ...settings, tagline: e.target.value })}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <Input
                  label="Contact Email"
                  type="email"
                  value={settings.contactEmail}
                  onChange={(e) => setSettings({ ...settings, contactEmail: e.target.value })}
                />
                <Input
                  label="Contact Phone"
                  value={settings.contactPhone}
                  onChange={(e) => setSettings({ ...settings, contactPhone: e.target.value })}
                />
                <Input
                  label="Instagram Handle"
                  value={settings.instagramHandle}
                  onChange={(e) => setSettings({ ...settings, instagramHandle: e.target.value })}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <Input
                  label="Daily Baking Capacity (Units / Day)"
                  type="number"
                  min={1}
                  value={String(settings.dailyBakingCapacity)}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      dailyBakingCapacity: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  required
                />
                <Input
                  label="Pre-order Lead Days (Min Advance)"
                  type="number"
                  min={0}
                  value={String(settings.preorderLeadDays)}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      preorderLeadDays: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  required
                />
                <Input
                  label="Max Advance Pre-order Days"
                  type="number"
                  min={1}
                  value={String(settings.maxPreorderDays)}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      maxPreorderDays: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  required
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <Textarea
                  label="Available Time Slots (one per line)"
                  rows={4}
                  value={timeSlotsText}
                  onChange={(e) => setTimeSlotsText(e.target.value)}
                />
                <div className="space-y-4">
                  <Input
                    label="Operating Hours"
                    value={settings.operatingHours}
                    onChange={(e) => setSettings({ ...settings, operatingHours: e.target.value })}
                  />
                  <Input
                    label="Offline Test Payment Label"
                    value={settings.offlinePaymentLabel}
                    onChange={(e) =>
                      setSettings({ ...settings, offlinePaymentLabel: e.target.value })
                    }
                  />
                </div>
              </div>

              <Input
                label="Announcement Banner Text"
                value={settings.announcementText}
                onChange={(e) => setSettings({ ...settings, announcementText: e.target.value })}
              />

              <div className="flex flex-wrap gap-6 rounded-2xl border border-espresso/10 bg-ivory p-4 text-xs font-medium text-espresso">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.acceptingOrders}
                    onChange={(e) =>
                      setSettings({ ...settings, acceptingOrders: e.target.checked })
                    }
                    className="h-4 w-4 accent-caramel"
                  />
                  Accepting Customer Orders
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.deliveryEnabled}
                    onChange={(e) =>
                      setSettings({ ...settings, deliveryEnabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-caramel"
                  />
                  Enable Delivery
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.pickupEnabled}
                    onChange={(e) =>
                      setSettings({ ...settings, pickupEnabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-caramel"
                  />
                  Enable Self-Pickup
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.offlinePaymentEnabled}
                    onChange={(e) =>
                      setSettings({ ...settings, offlinePaymentEnabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-caramel"
                  />
                  Enable Offline Payment (Testing)
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.announcementActive}
                    onChange={(e) =>
                      setSettings({ ...settings, announcementActive: e.target.checked })
                    }
                    className="h-4 w-4 accent-caramel"
                  />
                  Show Announcement Bar
                </label>
              </div>

              <div>
                <Button type="submit" variant="primary" size="md" disabled={saving}>
                  <Save className="h-4 w-4" />
                  {saving ? 'Saving Settings...' : 'Save Store Settings'}
                </Button>
              </div>
            </form>
          </Card>

          {/* Delivery Zones Manager */}
          <div className="grid gap-6 lg:grid-cols-12">
            <Card surface="linen" className="space-y-4 lg:col-span-7">
              <div className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-caramel" />
                <h3 className="font-serif text-xl font-semibold text-espresso">
                  Delivery Zones ({zones.length})
                </h3>
              </div>
              <p className="text-xs text-espresso/75">
                Leave PIN codes empty on a fallback zone to allow any PIN code, or restrict zones to
                specific comma-separated PIN codes.
              </p>

              {zones.length === 0 ? (
                <div className="rounded-xl border border-espresso/10 bg-ivory p-4 text-xs text-espresso/70">
                  No delivery zones found. Add a zone to enable delivery fee calculation.
                </div>
              ) : (
                <div className="space-y-3">
                  {zones.map((z) => (
                    <div
                      key={z.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-espresso/10 bg-ivory p-4 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-serif text-base font-semibold text-espresso">
                            {z.name}
                          </span>
                          <Badge tone={z.isActive ? 'caramel' : 'linen'}>
                            {z.isActive ? 'Active' : 'Paused'}
                          </Badge>
                        </div>
                        <p className="text-xs text-espresso/75">
                          Fee: <strong>{formatCurrency(z.deliveryFee)}</strong> · Min order:{' '}
                          {formatCurrency(z.minOrderAmount)}
                          {z.estimatedEta ? ` · ${z.estimatedEta}` : ''}
                        </p>
                        <p className="font-mono text-[11px] text-caramel">
                          {z.postalCodes.length > 0
                            ? `PINs: ${z.postalCodes.join(', ')}`
                            : 'Open PIN coverage (fallback zone)'}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            void toggleAdminDeliveryZone(z.id, !z.isActive).then(loadAll)
                          }
                        >
                          {z.isActive ? 'Pause' : 'Enable'}
                        </Button>
                        <button
                          type="button"
                          aria-label={`Delete zone ${z.name}`}
                          onClick={() => void deleteAdminDeliveryZone(z.id).then(loadAll)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-espresso/15 text-espresso/70 hover:bg-linen cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card surface="linen" className="h-fit space-y-4 lg:col-span-5">
              <h3 className="font-serif text-xl font-semibold text-espresso">Add Delivery Zone</h3>
              <form onSubmit={(e) => void handleCreateZone(e)} className="space-y-3.5">
                <Input
                  label="Zone Name"
                  placeholder="Central City Zone"
                  value={zoneName}
                  onChange={(e) => setZoneName(e.target.value)}
                  required
                />
                <Input
                  label="PIN Codes (comma-separated, or blank for all)"
                  placeholder="560001, 560002, 560034"
                  value={zonePins}
                  onChange={(e) => setZonePins(e.target.value)}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label="Delivery Fee (₹)"
                    type="number"
                    min={0}
                    value={zoneFee}
                    onChange={(e) => setZoneFee(e.target.value)}
                    required
                  />
                  <Input
                    label="Min Order (₹)"
                    type="number"
                    min={0}
                    value={zoneMinOrder}
                    onChange={(e) => setZoneMinOrder(e.target.value)}
                  />
                </div>
                <Input
                  label="Estimated Window Note"
                  value={zoneEta}
                  onChange={(e) => setZoneEta(e.target.value)}
                />
                <Button type="submit" variant="primary" size="md" fullWidth disabled={zoneSaving}>
                  <Plus className="h-4 w-4" />
                  {zoneSaving ? 'Adding Zone...' : 'Add Delivery Zone'}
                </Button>
              </form>
            </Card>
          </div>
        </div>
      ) : (
        <Card surface="linen" className="p-6 text-sm text-espresso/80">
          Configure <code className="font-mono">VITE_FIREBASE_API_KEY</code> and your{' '}
          <code className="font-mono">VITE_FIREBASE_PROJECT_ID</code> in{' '}
          <code className="font-mono">.env.local</code> to manage store settings.
        </Card>
      )}
    </div>
  );
}
