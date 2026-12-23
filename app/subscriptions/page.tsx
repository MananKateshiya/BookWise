import SubscriptionPricingTable from "@/components/SubscriptionPricingTable";
import ManageSubscriptionButton from "@/components/ManageSubscriptionButton";

export default function SubscriptionsPage() {
  return (
    <main className="clerk-subscriptions gap-8">
      <header className="space-y-3">
        <h1 className="page-title-xl text-center">Choose your reading plan</h1>
        <p className="subtitle text-center">
          Find the right amount of space for your BookWise library.
        </p>
      </header>

      <SubscriptionPricingTable />
      <ManageSubscriptionButton />
    </main>
  );
}
