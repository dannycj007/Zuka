/**
 * Channel-agnostic delivery interface (decision 5.2: build this way so
 * WhatsApp can slot in later without touching the send action or
 * delivery_events schema).
 */

export type SendMessageInput = {
  to: string;
  /** Full message body. Used as-is by HudumaSmsProvider (free-form SMS).
   * Ignored by WhatsAppProvider, which must send a pre-approved template
   * instead (Meta only allows free-form text within a 24h customer
   * service window, which doesn't apply to an organiser-initiated
   * invite) — use templateParams/language for that. */
  text: string;
  /** Ordered values substituted into the approved template's {{1}},
   * {{2}}, ... body placeholders. WhatsAppProvider-only. */
  templateParams?: string[];
  /** The app's own language code ("en" | "sw") for picking which
   * template translation to send. WhatsAppProvider-only — it maps this
   * to WhatsApp's own language codes internally. */
  language?: string;
  /** URL (public, or signed and short-lived) for the WhatsApp template's
   * required Image header. WhatsAppProvider-only, and mandatory in
   * practice: the approved event_invite template has an Image header on
   * every language variant, so a send without one fails. The caller
   * (delivery-actions.ts) is responsible for not attempting a WhatsApp
   * send at all when an event has no card image, rather than relying on
   * this provider to paper over it. */
  headerImageUrl?: string;
};

export type SendMessageResult =
  | { ok: true; providerMessageId: string | null }
  | { ok: false; errorCode: string | null; errorMessage: string };

export type DeliveryChannelName = "sms" | "whatsapp";
export type DeliveryProviderName = "hudumasms" | "whatsapp";

export interface DeliveryProvider {
  readonly channel: DeliveryChannelName;
  readonly providerName: DeliveryProviderName;
  send(input: SendMessageInput): Promise<SendMessageResult>;
}
