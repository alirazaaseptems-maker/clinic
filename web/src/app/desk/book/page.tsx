"use client";

import { BookingForm } from "@/components/BookingForm";
import { Shell } from "@/components/Shell";

export default function DeskBook() {
  return <Shell roles={["reception", "owner"]} title="New booking"><BookingForm /></Shell>;
}
