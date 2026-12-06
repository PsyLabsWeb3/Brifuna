"use client";
import { PrivyProvider } from "@privy-io/react-auth";
import { celo } from "viem/chains";
export const privyAppId = process.env.NEXT_PUBLIC_PRIVY_APP_ID;
export function Providers({ children }: { children: React.ReactNode }) {
  if (!privyAppId) return children;
  return <PrivyProvider appId={privyAppId} config={{
    loginMethods: ["email"], appearance: { theme: "#23284F", accentColor: "#F4C99E", showWalletLoginFirst: false },
    defaultChain: celo, supportedChains: [celo],
    embeddedWallets: { ethereum: { createOnLogin: "users-without-wallets" } },
  }}>{children}</PrivyProvider>;
}
