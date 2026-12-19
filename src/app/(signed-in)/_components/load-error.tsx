"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Alert } from "@/lib/components/alert/alert";

type LoadErrorProps = {
  title: string;
  pendingLabel: string;
  children: string;
};

export function LoadError({ title, pendingLabel, children }: LoadErrorProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Alert
      title={title}
      variant="error"
      announcement="assertive"
      action={{
        label: pending ? pendingLabel : "Reintentar",
        onClick: () => startTransition(() => router.refresh()),
        pending,
      }}
    >
      {children}
    </Alert>
  );
}
