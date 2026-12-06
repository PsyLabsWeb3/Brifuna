export type Brand = { id?: string; name: string; description: string; audience: string; tone: string; colors: string[]; references: string[] };
export type Proposal = { title: string; prompt: string; caption: string };
export type SellerAuthorization = {
  issuer: string; authorizationId: string; businessId: string; businessName: string;
  selfAgentId: string; agentAddress: string; payTo: string; serviceOrigin: string;
  resourcePrefix: string; authorizedAt: string; verificationUrl: string;
};
export type SellerStatus = { required: boolean; authorized: boolean; seller: SellerAuthorization | null };
export type Quote = {
  seller?: SellerAuthorization;
  id: string; payer: string; agent: string; payTo: string; asset: string; totalAtomic: string;
  baseAtomic: string; feeAtomic: string; expiresAt: string; contentHash: string; model: string;
};
export type Item = Proposal & { id: string; state: string; resultUrl?: string; previewUrl?: string; downloadUrl?: string; error?: string };
export type Order = {
  id: string; state: string; brief: string; brand: Brand; proposals: Proposal[]; items: Item[];
  quote?: Quote; payment: { state: string; txHash?: string } | null;
  self?: { agentId: string; agentAddress: string }; refundPendingAtomic: string; createdAt: string;
};
export function money(atomic: string) {
  const n = BigInt(atomic), fraction = (n % 1_000_000n).toString().padStart(6, "0").replace(/0+$/, "");
  return (n / 1_000_000n).toString() + (fraction ? "." + fraction : "");
}
