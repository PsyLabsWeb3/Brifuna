import type { Metadata } from "next";
import { Providers } from "@/components/providers";
import "./globals.css";
export const metadata: Metadata = {
  title: "Brifuna — Tu marca, en movimiento",
  description: "Convierte una idea en tres imágenes y sus textos. Tú apruebas; Brifuna se encarga del resto.",
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es"><body><Providers>{children}</Providers></body></html>;
}
