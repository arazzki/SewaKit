"use client";

import { Suspense } from "react";
import PageHeader from "@/components/PageHeader";
import { RentalLoading } from "@/components/rentals/RentalNotice";
import Button from "@/components/ui/button";
import { useRentalSession } from "@/context/RentalSessionContext";
import DisputeQueue from "./_components/DisputeQueue";
import MyDeposits from "./_components/MyDeposits";

export default function DisputesAndDepositPage() {
  const { session, isHydrating } = useRentalSession();
  const isAdmin = session.role === "moderator";

  return (
    <div className="flex min-h-screen flex-col">
      <PageHeader
        title={isAdmin ? "Putuskan Sengketa" : "Deposit & Denda Saya"}
        actions={
          <Button href={isAdmin ? "/admin/dashboard" : "/handover"} variant="outline">
            ← {isAdmin ? "Dashboard Admin" : "Serah Terima"}
          </Button>
        }
      />
      <main className="page-container flex-1 space-y-6 py-8 sm:py-10">
        {isHydrating ? <RentalLoading /> : isAdmin ? <DisputeQueue /> : (
          <Suspense fallback={<RentalLoading />}>
            <MyDeposits />
          </Suspense>
        )}
      </main>
    </div>
  );
}
