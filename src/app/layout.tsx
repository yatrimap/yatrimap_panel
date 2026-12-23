import type { Metadata } from "next";
import { AuthProvider } from "@/context/AuthContext";
import { Toaster } from "sonner";
import RaftTab from "@/components/admin/raft/raft-tab";
import "./globals.css";

export const metadata: Metadata = {
  title: "YatriMap Admin Panel",
  description: "Unified admin bookings and agents dashboard for YatriMap",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <AuthProvider>
          {children}
          <RaftTab />
          <Toaster />
        </AuthProvider>
      </body>
    </html>
  );
}
