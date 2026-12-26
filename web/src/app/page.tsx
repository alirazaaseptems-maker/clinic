"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { HOME_FOR_ROLE, useAuth } from "@/lib/auth";

/** Sends people to their own home, or to sign in. */
export default function Start() {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading) router.replace(user ? HOME_FOR_ROLE[user.role] : "/login");
  }, [loading, user, router]);
  return null;
}
