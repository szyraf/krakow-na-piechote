import type { Metadata } from "next";
import { CartView } from "@/components/cart-view";
import { currentUser } from "@/lib/api";

export const metadata: Metadata = { title: "Koszyk" };

export default async function CartPage() {
  const user = await currentUser();
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-4 py-6">
      <h1>Koszyk</h1>
      <CartView signedIn={user !== null} />
    </div>
  );
}
