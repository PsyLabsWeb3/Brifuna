import { x402Client } from "@x402/core/client";
import { encodePaymentSignatureHeader } from "@x402/core/http";
import type { PaymentRequired } from "@x402/core/types";
import { ExactEvmScheme } from "@x402/evm/exact/client";
import { createWalletClient, custom, type Address, type EIP1193Provider } from "viem";
import { celo } from "viem/chains";
import type { Quote } from "./types";
export function assertTerms(required: PaymentRequired, quote: Quote, resourceUrl: string) {
  if (required.x402Version !== 2 || required.resource?.url !== resourceUrl || required.accepts.length !== 1)
    throw new Error("El servicio devolvió unas condiciones de pago diferentes.");
  const r = required.accepts[0];
  if (r.network !== "eip155:42220" || r.scheme !== "exact" ||
    quote.asset.toLowerCase() !== "0xceba9300f2b948710d2653dd7b07f33a8b32118c" ||
    r.asset.toLowerCase() !== quote.asset.toLowerCase() ||
    r.payTo.toLowerCase() !== quote.payTo.toLowerCase() || r.amount !== quote.totalAtomic ||
    r.extra?.assetTransferMethod !== "eip3009" || r.extra?.name !== "USDC" || r.extra?.version !== "2" ||
    r.maxTimeoutSeconds <= 0 || r.maxTimeoutSeconds > 120)
    throw new Error("El pago no coincide con la cotización aprobada.");
}
export async function signPayment(required: PaymentRequired, quote: Quote, provider: EIP1193Provider) {
  const wallet = createWalletClient({ account: quote.payer as Address, chain: celo, transport: custom(provider) });
  const client = new x402Client();
  client.register("eip155:42220", new ExactEvmScheme({
    address: quote.payer as Address,
    async signTypedData(args) {
      const message = args.message as Record<string, unknown>;
      if (args.primaryType !== "TransferWithAuthorization" || Number(args.domain?.chainId) !== 42220 ||
        String(args.domain?.verifyingContract).toLowerCase() !== quote.asset.toLowerCase() ||
        String(message.from).toLowerCase() !== quote.payer.toLowerCase() ||
        String(message.to).toLowerCase() !== quote.payTo.toLowerCase() ||
        String(message.value) !== quote.totalAtomic ||
        Number(message.validBefore) > Math.floor(Date.now() / 1000) + 125)
        throw new Error("La solicitud de firma no coincide con tu compra.");
      return wallet.signTypedData(args as Parameters<typeof wallet.signTypedData>[0]);
    },
  }, { rpcUrl: process.env.NEXT_PUBLIC_CELO_RPC_URL ?? "https://forno.celo.org" }));
  return encodePaymentSignatureHeader(await client.createPaymentPayload(required));
}
