import Link from "next/link";
import { InquireForm } from "./inquire-form";
import { Logo } from "@/components/ui/logo";
import { Card } from "@/components/ui/card";
import { NavArrows } from "@/components/ui/nav-arrows";

export default function InquirePage() {
  return (
    <main className="flex flex-1 flex-col px-4 py-16">
      <div className="mx-auto w-full max-w-sm">
        <div className="flex items-center justify-between">
          <NavArrows />
          <Link href="/">
            <Logo size={36} />
          </Link>
          <span className="w-8" />
        </div>

        <Card className="mt-8 p-8">
          <h1 className="font-display text-xl font-bold tracking-tight">
            Tell us about your event
          </h1>
          <p className="mt-1 text-sm text-muted">
            No account needed yet — send us a few details and we&apos;ll set
            things up with you.
          </p>

          <div className="mt-8">
            <InquireForm />
          </div>
        </Card>

        <p className="mt-6 text-center text-sm text-muted">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-brand-orange-light hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
