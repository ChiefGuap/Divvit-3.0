import type { Metadata } from "next";
import { ProtoHeader } from "./_kit/Chrome";
import "./_kit/proto.css";

/* /proto/a, /proto/b, /proto/c: three homepage directions to compare on
   localhost. Not linked from anywhere, hidden from search, and safe to delete
   as a folder (with public/proto) once a direction is picked. */
export const metadata: Metadata = { title: "Prototype", robots: { index: false, follow: false } };

export default function ProtoLayout({ children }: { children: React.ReactNode }) {
  return <div className="proto"><ProtoHeader />{children}</div>;
}
