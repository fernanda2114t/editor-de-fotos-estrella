import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Estudio Estrella",
  description: "Editor de pósteres del Club Deportivo Estrella.",
  icons: { icon: "/estrella/recursos/estrella.png" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es-CL"><body>{children}</body></html>;
}

